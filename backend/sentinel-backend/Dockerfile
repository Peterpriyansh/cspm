# ==============================================================================
# Sentinel CSPM Backend Multi-Stage Production Dockerfile
# ==============================================================================

# Stage 1: Build JAR using Maven & Eclipse Temurin JDK 21
FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /app

# Copy Maven wrapper and POM first for layer caching
COPY mvnw mvnw.cmd pom.xml ./
COPY .mvn .mvn/
RUN chmod +x ./mvnw && ./mvnw dependency:go-offline -B || true

# Copy source code and build production jar
COPY src ./src
RUN ./mvnw clean package -DskipTests -B

# Stage 2: Minimal Distroless / JRE 21 Runtime
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

# Add non-privileged application user for container security
RUN addgroup -S sentinel && adduser -S sentinel -G sentinel && apk add --no-cache curl

# Copy packaged jar from builder stage
COPY --from=builder /app/target/*.jar app.jar
RUN chown -R sentinel:sentinel /app

USER sentinel

EXPOSE 8080

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
