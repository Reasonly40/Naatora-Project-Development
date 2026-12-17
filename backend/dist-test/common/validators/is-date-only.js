"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IsDateOnly = IsDateOnly;
const class_validator_1 = require("class-validator");
const date_only_1 = require("../utils/date-only");
function IsDateOnly(options) {
    return (object, propertyName) => (0, class_validator_1.registerDecorator)({
        name: 'isDateOnly',
        target: object.constructor,
        propertyName,
        options: {
            message: `${propertyName} must be a valid date in YYYY-MM-DD format`,
            ...options,
        },
        validator: { validate: (value) => (0, date_only_1.isValidDateOnly)(value) },
    });
}
//# sourceMappingURL=is-date-only.js.map