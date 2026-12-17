"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const common_1 = require("@nestjs/common");
const config_1 = require("@nestjs/config");
const core_1 = require("@nestjs/core");
const platform_fastify_1 = require("@nestjs/platform-fastify");
const swagger_1 = require("@nestjs/swagger");
const cookie_1 = __importDefault(require("@fastify/cookie"));
const helmet_1 = __importDefault(require("@fastify/helmet"));
const app_module_1 = require("./app.module");
const business_exception_1 = require("./common/exceptions/business.exception");
const API_PREFIX = 'api/v1';
function flattenValidationErrors(errors) {
    return errors.map((e) => ({
        field: e.property,
        messages: Object.values(e.constraints ?? {}),
    }));
}
async function bootstrap() {
    const app = await core_1.NestFactory.create(app_module_1.AppModule, new platform_fastify_1.FastifyAdapter({ trustProxy: true }));
    const config = app.get(config_1.ConfigService);
    const isProd = config.get('NODE_ENV') === 'production';
    app.setGlobalPrefix(API_PREFIX);
    await app.register(helmet_1.default, { contentSecurityPolicy: isProd ? undefined : false });
    await app.register(cookie_1.default);
    app.enableCors({
        origin: config.getOrThrow('CORS_ORIGIN').split(','),
        credentials: true,
    });
    app.useGlobalPipes(new common_1.ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        exceptionFactory: (errors) => new business_exception_1.BusinessException('VALIDATION_ERROR', 'Validation failed', 400, flattenValidationErrors(errors)),
    }));
    if (!isProd) {
        const swaggerConfig = new swagger_1.DocumentBuilder()
            .setTitle('Naatora API')
            .setDescription('Plan • Organize • Achieve')
            .setVersion('0.1.0')
            .addBearerAuth()
            .build();
        swagger_1.SwaggerModule.setup('docs', app, swagger_1.SwaggerModule.createDocument(app, swaggerConfig));
    }
    app.enableShutdownHooks();
    const port = config.getOrThrow('PORT');
    await app.listen(port, '0.0.0.0');
    const logger = new common_1.Logger('Bootstrap');
    logger.log(`API:     http://localhost:${port}/${API_PREFIX}`);
    if (!isProd)
        logger.log(`Swagger: http://localhost:${port}/docs`);
}
void bootstrap();
//# sourceMappingURL=main.js.map