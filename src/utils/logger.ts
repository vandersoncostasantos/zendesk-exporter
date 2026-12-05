export class Logger {
  private startTime: number;

  constructor() {
    this.startTime = Date.now();
  }

  info(message: string): void {
    console.log(`[INFO] ${message}`);
  }

  success(message: string): void {
    console.log(`✅ ${message}`);
  }

  error(message: string): void {
    console.error(`❌ ${message}`);
  }

  warn(message: string): void {
    console.warn(`⚠️  ${message}`);
  }

  progress(message: string): void {
    console.log(`├─ ${message}`);
  }

  final(message: string): void {
    console.log(`└─ ${message}`);
  }

  getElapsedTime(): string {
    const elapsed = (Date.now() - this.startTime) / 1000;
    return `${elapsed.toFixed(1)}s`;
  }
}
