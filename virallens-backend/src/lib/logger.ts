// Simple logging utility for the application

enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

class Logger {
  private level: LogLevel = LogLevel.INFO;

  setLevel(level: 'debug' | 'info' | 'warn' | 'error') {
    this.level = LogLevel[level.toUpperCase() as keyof typeof LogLevel];
  }

  private log(level: LogLevel, context: string, message: string, data?: any) {
    if (level < this.level) return;

    const timestamp = new Date().toISOString();
    const levelStr = LogLevel[level];
    const prefix = `[${timestamp}] [${levelStr}] [${context}]`;

    if (data) {
      console.log(prefix, message, data);
    } else {
      console.log(prefix, message);
    }
  }

  debug(context: string, message: string, data?: any) {
    this.log(LogLevel.DEBUG, context, message, data);
  }

  info(context: string, message: string, data?: any) {
    this.log(LogLevel.INFO, context, message, data);
  }

  warn(context: string, message: string, data?: any) {
    this.log(LogLevel.WARN, context, message, data);
  }

  error(context: string, message: string, error?: any) {
    this.log(LogLevel.ERROR, context, message, error);
    if (error?.stack) {
      console.error(error.stack);
    }
  }
}

export const logger = new Logger();

// Set log level from environment
if (process.env.NODE_ENV === 'development') {
  logger.setLevel('debug');
} else if (process.env.NODE_ENV === 'production') {
  logger.setLevel('info');
}
