export class ObjectPool<T> {
  private pool: T[] = [];
  private factory: () => T;
  private resetFn: (obj: T, ...args: any[]) => void;

  constructor(factory: () => T, resetFn: (obj: T, ...args: any[]) => void, initialSize = 0) {
    this.factory = factory;
    this.resetFn = resetFn;
    for (let i = 0; i < initialSize; i++) {
      this.pool.push(this.factory());
    }
  }

  acquire(...args: any[]): T {
    const obj = this.pool.length > 0 ? this.pool.pop()! : this.factory();
    this.resetFn(obj, ...args);
    return obj;
  }

  release(obj: T): void {
    this.pool.push(obj);
  }
}
