/**
 * Custom application logger providing structured output and timing tags.
 * Follows enterprise software engineering logging standards.
 */

export class Logger {
  private static format(level: string, message: string, context?: string): string {
    const timestamp = new Date().toISOString();
    const contextTag = context ? `[${context}]` : "[CoreApp]";
    return `[${timestamp}] ${level.padEnd(5)} ${contextTag}: ${message}`;
  }

  static info(message: string, context?: string) {
    console.log(this.format("INFO", message, context));
  }

  static warn(message: string, context?: string) {
    console.warn(this.format("WARN", message, context));
  }

  static error(message: string, error?: any, context?: string) {
    const errorDetails = error 
      ? ` | Details: ${error instanceof Error ? error.message : JSON.stringify(error)}`
      : "";
    console.error(this.format("ERROR", `${message}${errorDetails}`, context));
    if (error && error.stack) {
      console.error(error.stack);
    }
  }

  static api(method: string, path: string, statusCode: number, durationMs: number) {
    const level = statusCode >= 400 ? "WARN" : "INFO";
    const msg = `${method.toUpperCase()} ${path} - Responded holding Status [${statusCode}] in ${durationMs}ms`;
    console.log(this.format(level, msg, "REST_GATEWAY"));
  }
}
