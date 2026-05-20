export class DomainError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export class ProductUnavailableError extends DomainError {
  constructor() {
    super("Product is not available for purchase", "PRODUCT_UNAVAILABLE");
    this.name = "ProductUnavailableError";
  }
}
