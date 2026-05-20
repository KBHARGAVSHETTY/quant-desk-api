import React, { useState } from "react";
import { Play, Code, CheckCircle, AlertTriangle, Key, Send, Copy, FileText, Globe } from "lucide-react";

interface ApiPlaygroundProps {
  token: string | null;
  onRefreshSignals: () => void;
  onRefreshMetrics: () => void;
  onRefreshWatchlist: () => void;
}

interface EndpointDefinition {
  id: string;
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  description: string;
  roles: "Public" | "Member Required" | "Admin Only";
  bodyParams?: { key: string; type: string; required: boolean; placeholder: string; defaultValue?: string; options?: string[] }[];
  queryParams?: { key: string; type: string; required: boolean; placeholder: string; defaultValue?: string }[];
  pathParams?: { key: string; type: string; required: boolean; placeholder: string; defaultValue?: string }[];
}

export default function ApiPlayground({ token, onRefreshSignals, onRefreshMetrics, onRefreshWatchlist }: ApiPlaygroundProps) {
  const [selectedEndpoint, setSelectedEndpoint] = useState<string>("auth_login");
  const [customToken, setCustomToken] = useState<string>("");
  const [useActiveSessionToken, setUseActiveSessionToken] = useState<boolean>(true);
  
  // Dynamic form state maps
  const [formInputs, setFormInputs] = useState<Record<string, string>>({});
  
  // API Response visual state
  const [responseStatus, setResponseStatus] = useState<number | null>(null);
  const [responseStatusText, setResponseStatusText] = useState<string>("");
  const [responseText, setResponseText] = useState<string>("");
  const [apiLatency, setApiLatency] = useState<number | null>(null);
  const [apiLoading, setApiLoading] = useState<boolean>(false);

  // Define Swagger Spec
  const endpoints: EndpointDefinition[] = [
    {
      id: "auth_register",
      method: "POST",
      path: "/api/v1/auth/register",
      description: "Registers a new user inside the memory clusters. Can pass a special administrative code to register with admin role permissions directly.",
      roles: "Public",
      bodyParams: [
        { key: "email", type: "string", required: true, placeholder: "email@primetrade.ai", defaultValue: "pioneer@primetrade.ai" },
        { key: "password", type: "string", required: true, placeholder: "minimum 6 chars", defaultValue: "trader99" },
        { key: "fullName", type: "string", required: true, placeholder: "Full name", defaultValue: "James Quant" },
        { key: "secretCode", type: "string", required: false, placeholder: "For ADMIN level, use: ADMIN_QUANT_PASS", defaultValue: "" },
      ]
    },
    {
      id: "auth_login",
      method: "POST",
      path: "/api/v1/auth/login",
      description: "Authenticates users via hashed credential matching. Returns a high-security access session JSON Web Token.",
      roles: "Public",
      bodyParams: [
        { key: "email", type: "string", required: true, placeholder: "member@primetrade.ai / admin@primetrade.ai", defaultValue: "member@primetrade.ai" },
        { key: "password", type: "string", required: true, placeholder: "memberpassword / adminpassword", defaultValue: "memberpassword" },
      ]
    },
    {
      id: "auth_me",
      method: "GET",
      path: "/api/v1/auth/me",
      description: "Validates active JWT within authorization headers and hydrates self profiles.",
      roles: "Member Required"
    },
    {
      id: "signals_list",
      method: "GET",
      path: "/api/v1/signals",
      description: "Queries all published quant-strategy signals inside the routing state. Supports optional query parameters for quick filters.",
      roles: "Public",
      queryParams: [
        { key: "status", type: "string", required: false, placeholder: "e.g., ACTIVE or EXPIRED" },
        { key: "symbol", type: "string", required: false, placeholder: "e.g., BTC/USDT" }
      ]
    },
    {
      id: "signals_get",
      method: "GET",
      path: "/api/v1/signals/:id",
      description: "Retrieves complete detailed schema logs for a single trading signal record.",
      roles: "Public",
      pathParams: [
        { key: "id", type: "string", required: true, placeholder: "sig_btc_buy", defaultValue: "sig_btc_buy" }
      ]
    },
    {
      id: "signals_create",
      method: "POST",
      path: "/api/v1/signals",
      description: "Creates and publishes a high-probability quant strategy signal. Performs mathematical and boundary checks.",
      roles: "Admin Only",
      bodyParams: [
        { key: "symbol", type: "string", required: true, placeholder: "e.g., SOL/USDT", defaultValue: "SOL/USDT" },
        { key: "direction", type: "select", required: true, placeholder: "BUY / SELL", defaultValue: "BUY", options: ["BUY", "SELL"] },
        { key: "entryPrice", type: "number", required: true, placeholder: "entry execution trigger target", defaultValue: "145.50" },
        { key: "stopLoss", type: "number", required: true, placeholder: "risk barrier exit price", defaultValue: "138.00" },
        { key: "takeProfit", type: "number", required: true, placeholder: "yield profit exit price", defaultValue: "162.00" },
        { key: "timeframe", type: "string", required: false, placeholder: "time aggregation (e.g. 1H, 4H, 1D)", defaultValue: "4H" },
        { key: "leverage", type: "number", required: false, placeholder: "multiplication factor (e.g., 10)", defaultValue: "5" },
        { key: "indicator", type: "string", required: false, placeholder: "analytical metrics (e.g. RSI divergence)", defaultValue: "MACD Crossover" },
        { key: "notes", type: "string", required: false, placeholder: "text analysis and chart summaries", defaultValue: "Entering near hourly support block." },
      ]
    },
    {
      id: "signals_update",
      method: "PUT",
      path: "/api/v1/signals/:id",
      description: "Updates or expires properties on an existing published trade signal. Performs recalculations and records new updatedAt values.",
      roles: "Admin Only",
      pathParams: [
        { key: "id", type: "string", required: true, placeholder: "sig_avax_expired", defaultValue: "sig_avax_expired" }
      ],
      bodyParams: [
        { key: "status", type: "select", required: false, placeholder: "ACTIVE / EXPIRED", defaultValue: "EXPIRED", options: ["ACTIVE", "EXPIRED"] },
        { key: "notes", type: "string", required: false, placeholder: "New notes", defaultValue: "Signal targets successfully achieved on secondary leg!" },
      ]
    },
    {
      id: "signals_delete",
      method: "DELETE",
      path: "/api/v1/signals/:id",
      description: "Permanently expunges a quant strategy signal record from active repositories.",
      roles: "Admin Only",
      pathParams: [
        { key: "id", type: "string", required: true, placeholder: "ID of signal to delete" }
      ]
    },
    {
      id: "watchlist_list",
      method: "GET",
      path: "/api/v1/watchlist",
      description: "Retrieves complete personalized price trigger watchlists mapped to the current authenticated Session Owner.",
      roles: "Member Required"
    },
    {
      id: "watchlist_add",
      method: "POST",
      path: "/api/v1/watchlist",
      description: "Tracks an alert target by adding a coordinate indicator mapping user ID, target signal ref, custom alert trigger, and custom notes.",
      roles: "Member Required",
      bodyParams: [
        { key: "signalId", type: "string", required: true, placeholder: "e.g., sig_btc_buy", defaultValue: "sig_btc_buy" },
        { key: "triggerPrice", type: "number", required: false, placeholder: "trigger alert at price (optional)", defaultValue: "91450" },
        { key: "notes", type: "string", required: false, placeholder: "Custom tracker notes", defaultValue: "Notify me immediately on RSI bottom refresh" },
      ]
    },
    {
      id: "watchlist_delete",
      method: "DELETE",
      path: "/api/v1/watchlist/:id",
      description: "Removes an active alert tracking node mapped to the session user.",
      roles: "Member Required",
      pathParams: [
        { key: "id", type: "string", required: true, placeholder: "e.g., w_1" }
      ]
    },
    {
      id: "metrics_view",
      method: "GET",
      path: "/api/v1/metrics",
      description: "Diagnostic routing that retrieves active server memory metrics and telemetry records.",
      roles: "Public"
    }
  ];

  const currentEndpoint = endpoints.find(e => e.id === selectedEndpoint) || endpoints[1];

  // Initialize input default values when selectedEndpoint changes
  React.useEffect(() => {
    const defaults: Record<string, string> = {};
    if (currentEndpoint.pathParams) {
      currentEndpoint.pathParams.forEach(param => {
        defaults[`path_${param.key}`] = param.defaultValue || "";
      });
    }
    if (currentEndpoint.queryParams) {
      currentEndpoint.queryParams.forEach(param => {
        defaults[`query_${param.key}`] = param.defaultValue || "";
      });
    }
    if (currentEndpoint.bodyParams) {
      currentEndpoint.bodyParams.forEach(param => {
        defaults[`body_${param.key}`] = param.defaultValue || "";
      });
    }
    setFormInputs(defaults);
  }, [selectedEndpoint]);

  const handleInputChange = (key: string, value: string) => {
    setFormInputs(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const executeApiQuery = async () => {
    setApiLoading(true);
    setResponseStatus(null);
    setResponseStatusText("");
    setResponseText("");
    setApiLatency(null);

    const startTime = Date.now();
    let computedUrl = currentEndpoint.path;

    // 1. Substitute Path Parameters
    if (currentEndpoint.pathParams) {
      currentEndpoint.pathParams.forEach(param => {
        const val = formInputs[`path_${param.key}`] || param.defaultValue || "";
        computedUrl = computedUrl.replace(`:${param.key}`, encodeURIComponent(val));
      });
    }

    // 2. Append Query Parameters
    const queryParts: string[] = [];
    if (currentEndpoint.queryParams) {
      currentEndpoint.queryParams.forEach(param => {
        const val = formInputs[`query_${param.key}`];
        if (val) {
          queryParts.push(`${param.key}=${encodeURIComponent(val)}`);
        }
      });
    }
    if (queryParts.length > 0) {
      computedUrl += `?${queryParts.join("&")}`;
    }

    // 3. Build HTTP headers
    const headers: Record<string, string> = {
      "Content-Type": "application/json"
    };

    const activeToken = useActiveSessionToken ? token : customToken;
    if (activeToken) {
      headers["Authorization"] = `Bearer ${activeToken}`;
    }

    // 4. Compile Body
    let body: string | undefined = undefined;
    if (currentEndpoint.method !== "GET" && currentEndpoint.bodyParams) {
      const payload: Record<string, any> = {};
      currentEndpoint.bodyParams.forEach(param => {
        const rawValue = formInputs[`body_${param.key}`];
        // Parse numbers correctly to feed quantitative validations
        if (param.type === "number" && rawValue !== undefined) {
          payload[param.key] = rawValue === "" ? "" : Number(rawValue);
        } else {
          payload[param.key] = rawValue !== undefined ? rawValue : param.defaultValue;
        }
      });
      body = JSON.stringify(payload);
    }

    try {
      const res = await fetch(computedUrl, {
        method: currentEndpoint.method,
        headers,
        body
      });

      const latency = Date.now() - startTime;
      setApiLatency(latency);
      setResponseStatus(res.status);
      setResponseStatusText(res.statusText);

      const json = await res.json();
      setResponseText(JSON.stringify(json, null, 2));

      // Auto-trigger grid updates to synchronize dashboard on mutation calls!
      if (res.status >= 200 && res.status < 300) {
        if (computedUrl.includes("/signals")) {
          onRefreshSignals();
        }
        if (computedUrl.includes("/watchlist")) {
          onRefreshWatchlist();
        }
        onRefreshMetrics();
      }
    } catch (err: any) {
      const latency = Date.now() - startTime;
      setApiLatency(latency);
      setResponseStatus(500);
      setResponseStatusText("FETCH_FAILURE");
      setResponseText(JSON.stringify({
        success: false,
        error: "Network Fetch Failure",
        message: err.message || "Failed to make HTTP socket contact with server endpoint."
      }, null, 2));
    } finally {
      setApiLoading(false);
    }
  };

  const getMethodBadgeClass = (method: string) => {
    switch (method) {
      case "GET": return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
      case "POST": return "bg-sky-500/10 text-sky-400 border-sky-500/20";
      case "PUT": return "bg-amber-500/10 text-amber-400 border-amber-500/20";
      case "DELETE": return "bg-rose-500/10 text-rose-400 border-rose-500/20";
      default: return "bg-slate-500/10 text-slate-400 border-slate-500/20";
    }
  };

  const getRoleBadgeClass = (role: string) => {
    switch (role) {
      case "Public": return "bg-slate-200/10 text-slate-300";
      case "Member Required": return "bg-sky-500/10 text-sky-300 border border-sky-500/15";
      case "Admin Only": return "bg-amber-500/10 text-amber-300 border border-amber-500/15";
      default: return "bg-slate-200/10 text-slate-300";
    }
  };

  return (
    <div id="api-playground-container" className="grid grid-cols-1 xl:grid-cols-12 gap-6 fade-in">
      
      {/* Endpoint Navigation Sidebar */}
      <div className="xl:col-span-5 space-y-4">
        <div className="border-b border-white/5 pb-2">
          <h3 className="text-base font-display font-semibold text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-emerald-400" />
            Interactive REST Routing Suite
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Standard <strong>REST API v1</strong> mapping schema. Select an endpoint to view documentation and trigger hot-tests inside the sandbox.
          </p>
        </div>

        <div className="max-h-[500px] overflow-y-auto space-y-2 pr-2">
          {endpoints.map((ep) => {
            const isSelected = selectedEndpoint === ep.id;
            return (
              <button
                key={ep.id}
                onClick={() => setSelectedEndpoint(ep.id)}
                className={`w-full p-3 rounded-xl border text-left transition-all flex flex-col gap-2 ${
                  isSelected
                    ? "bg-slate-900 border-emerald-500/50 shadow-lg shadow-emerald-500/5"
                    : "bg-slate-950/40 border-white/5 hover:border-white/10 hover:bg-slate-900/40"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded border ${getMethodBadgeClass(ep.method)} font-mono`}>
                      {ep.method}
                    </span>
                    <span className="text-[11px] font-mono font-medium text-slate-200 tracking-tight">
                      {ep.path}
                    </span>
                  </div>
                  <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded ${getRoleBadgeClass(ep.roles)}`}>
                    {ep.roles}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 line-clamp-1">
                  {ep.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Security / Token Controller Box */}
        <div className="p-4 rounded-xl border border-white/5 bg-slate-950/40 space-y-3">
          <h4 className="text-xs font-semibold text-slate-300 font-display flex items-center gap-1.5">
            <Key className="w-3.5 h-3.5 text-amber-400" />
            Sandbox Security & Credentials Header
          </h4>
          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={useActiveSessionToken}
                onChange={(e) => setUseActiveSessionToken(e.target.checked)}
                className="rounded bg-slate-900 border-white/10 text-emerald-500 focus:ring-0 w-3.5 h-3.5"
              />
              <span className="text-[10px] text-slate-400 font-medium">Use Active Dashboard JWT Header (if authenticated)</span>
            </label>

            {!useActiveSessionToken && (
              <div className="space-y-1">
                <p className="text-[9px] text-slate-500 font-mono">Custom Bearer Token</p>
                <input
                  type="text"
                  value={customToken}
                  onChange={(e) => setCustomToken(e.target.value)}
                  placeholder="Paste manual JWT payload..."
                  className="w-full text-[10px] font-mono p-2 rounded bg-slate-900 border border-white/10 focus:border-emerald-500 text-white placeholder-slate-600 focus:outline-none"
                />
              </div>
            )}

            {token && useActiveSessionToken && (
              <div className="p-2 rounded bg-emerald-500/5 border border-emerald-500/10 flex items-center justify-between">
                <span className="text-[9px] text-emerald-400 font-mono font-medium truncate max-w-[220px]">
                  Active Session Token Verified : Bearer {token.substring(0, 15)}...
                </span>
                <span className="text-[8px] bg-emerald-500/20 text-emerald-300 font-bold px-1 py-0.5 rounded font-mono">LIVE</span>
              </div>
            )}
            
            {!token && useActiveSessionToken && (
              <div className="p-2 rounded bg-amber-500/5 border border-amber-500/10">
                <span className="text-[9px] text-amber-400 font-mono font-medium">
                  Anonymous Session. Requests requiring credentials will fail (401) unless you register or use a manual token. Very useful to test API error handling!
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Live Controller Forms & Response Sandbox Panel */}
      <div className="xl:col-span-7 space-y-4">
        {/* Endpoint Documentation Card */}
        <div className="p-4 rounded-xl border border-white/5 bg-slate-900/60 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-white/5 pb-2">
            <div>
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border ${getMethodBadgeClass(currentEndpoint.method)} font-mono`}>
                  {currentEndpoint.method}
                </span>
                <span className="text-sm font-mono font-semibold text-white">
                  {currentEndpoint.path}
                </span>
              </div>
              <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed font-sans">
                {currentEndpoint.description}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Input Parameter Form Fields */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-amber-300 font-mono flex items-center gap-1">
                <FileText className="w-3.5 h-3.5" />
                INPUT PARAMETERS
              </h4>

              {/* Render dynamic Path Params */}
              {currentEndpoint.pathParams && (
                <div className="space-y-2 border-l border-amber-500/20 pl-2">
                  <p className="text-[10px] font-bold text-amber-400 font-mono">Path Parameters</p>
                  {currentEndpoint.pathParams.map(param => (
                    <div key={param.key} className="space-y-1">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-mono text-slate-300 font-semibold">{param.key} <span className="text-rose-400">*</span></span>
                        <span className="text-slate-500 font-mono text-[9px]">{param.type}</span>
                      </div>
                      <input
                        type="text"
                        value={formInputs[`path_${param.key}`] || ""}
                        onChange={(e) => handleInputChange(`path_${param.key}`, e.target.value)}
                        placeholder={param.placeholder}
                        className="w-full text-xs p-2 rounded bg-slate-950 border border-white/10 text-white focus:border-amber-400 focus:outline-none placeholder-slate-600 font-mono"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Render dynamic Query Params */}
              {currentEndpoint.queryParams && (
                <div className="space-y-2 border-l border-emerald-500/20 pl-2">
                  <p className="text-[10px] font-bold text-emerald-400 font-mono">Query Parameters</p>
                  {currentEndpoint.queryParams.map(param => (
                    <div key={param.key} className="space-y-1">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-mono text-slate-300">{param.key} {param.required && <span className="text-rose-400">*</span>}</span>
                        <span className="text-slate-500 font-mono text-[9px]">{param.type}</span>
                      </div>
                      <input
                        type="text"
                        value={formInputs[`query_${param.key}`] || ""}
                        onChange={(e) => handleInputChange(`query_${param.key}`, e.target.value)}
                        placeholder={param.placeholder}
                        className="w-full text-xs p-2 rounded bg-slate-950 border border-white/10 text-white focus:border-emerald-500 focus:outline-none placeholder-slate-600 font-mono"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Render dynamic JSON Body Fields */}
              {currentEndpoint.bodyParams && (
                <div className="space-y-2 border-l border-sky-500/20 pl-2">
                  <p className="text-[10px] font-bold text-sky-400 font-mono">JSON Body Fields</p>
                  {currentEndpoint.bodyParams.map(param => (
                    <div key={param.key} className="space-y-1">
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-mono text-slate-300 font-semibold">{param.key} {param.required && <span className="text-rose-400">*</span>}</span>
                        <span className="text-slate-500 font-mono text-[9px]">{param.type}</span>
                      </div>
                      
                      {param.type === "select" ? (
                        <select
                          value={formInputs[`body_${param.key}`] || ""}
                          onChange={(e) => handleInputChange(`body_${param.key}`, e.target.value)}
                          className="w-full text-xs p-2 rounded bg-slate-950 border border-white/10 text-white focus:border-sky-500 focus:outline-none font-sans"
                        >
                          {param.options?.map(opt => (
                            <option key={opt} value={opt} className="bg-slate-950 text-white">{opt}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={param.type === "number" ? "number" : "text"}
                          step="any"
                          value={formInputs[`body_${param.key}`] || ""}
                          onChange={(e) => handleInputChange(`body_${param.key}`, e.target.value)}
                          placeholder={param.placeholder}
                          className="w-full text-xs p-2 rounded bg-slate-950 border border-white/10 text-white focus:border-sky-500 focus:outline-none placeholder-slate-600 font-mono"
                        />
                      )}
                    </div>
                  ))}
                </div>
              )}

              {!currentEndpoint.pathParams && !currentEndpoint.queryParams && !currentEndpoint.bodyParams && (
                <p className="text-[10px] text-slate-500 italic pb-2">No inputs needed for this REST endpoint.</p>
              )}

              <button
                onClick={executeApiQuery}
                disabled={apiLoading}
                className="w-full flex items-center justify-center gap-2 p-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-all disabled:opacity-50 cursor-pointer shadow-md shadow-emerald-500/10 mt-4 active:scale-[0.98]"
              >
                <Send className="w-3.5 h-3.5" />
                {apiLoading ? "PROCESSING RESPONSE..." : "EXECUTE ENDPOINT QUERY"}
              </button>
            </div>

            {/* Live Response Code Logger Block */}
            <div className="flex flex-col h-full min-h-[350px]">
              <div className="flex items-center justify-between text-xs font-mono border-b border-white/5 pb-2 mb-2">
                <span className="text-slate-400 flex items-center gap-1">
                  <Code className="w-3.5 h-3.5 text-slate-400" />
                  RESPONSE TERMINAL
                </span>
                
                {apiLatency !== null && (
                  <span className="text-[10px] text-slate-500 font-mono font-medium">
                    RTT: {apiLatency}ms
                  </span>
                )}
              </div>

              <div className="flex-1 flex flex-col rounded-xl bg-slate-950 border border-white/5 overflow-hidden">
                {/* Result header displaying status codes */}
                {responseStatus !== null ? (
                  <div className={`p-2 font-mono text-[10px] flex items-center gap-2 border-b border-white/5 justify-between ${
                    responseStatus >= 200 && responseStatus < 300
                      ? "bg-emerald-500/5 text-emerald-400"
                      : responseStatus >= 400 && responseStatus < 500
                        ? "bg-orange-500/5 text-orange-400"
                        : "bg-rose-500/5 text-rose-400"
                  }`}>
                    <div className="flex items-center gap-1.5 font-bold">
                      {responseStatus >= 200 && responseStatus < 300 ? (
                        <CheckCircle className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      HTTP Status: {responseStatus} ({responseStatusText})
                    </div>
                  </div>
                ) : (
                  <div className="p-3 text-[11px] text-slate-500 italic text-center flex-1 flex flex-col items-center justify-center">
                    <Code className="w-8 h-8 text-slate-700 mb-2 stroke-[1.5]" />
                    <span>Run an API query above. The output JSON tree will render here in real-time.</span>
                  </div>
                )}

                {responseStatus !== null && (
                  <div className="p-3 overflow-auto flex-1 font-mono text-[10px] select-text">
                    <pre className="text-slate-300 leading-snug whitespace-pre-wrap">{responseText}</pre>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
