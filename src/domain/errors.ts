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

export class UnsupportedFileTypeError extends DomainError {
  constructor(mimeType: string) {
    super(`Unsupported file type: ${mimeType}`, "UNSUPPORTED_FILE_TYPE");
    this.name = "UnsupportedFileTypeError";
  }
}

export class MissingFileUploadError extends DomainError {
  constructor() {
    super("Missing multipart file", "MISSING_FILE_UPLOAD");
    this.name = "MissingFileUploadError";
  }
}
