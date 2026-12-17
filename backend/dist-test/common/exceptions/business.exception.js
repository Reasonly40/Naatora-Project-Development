"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BusinessException = void 0;
const common_1 = require("@nestjs/common");
class BusinessException extends common_1.HttpException {
    code;
    details;
    constructor(code, message, status = common_1.HttpStatus.UNPROCESSABLE_ENTITY, details = null) {
        super(message, status);
        this.code = code;
        this.details = details;
    }
}
exports.BusinessException = BusinessException;
//# sourceMappingURL=business.exception.js.map