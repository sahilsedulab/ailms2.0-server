# ------------------------------------
# 1. BUILD STAGE: Compiles TypeScript
# ------------------------------------
FROM node:18-alpine AS build
WORKDIR /usr/src/app

# Copy package files and install dependencies
# A separate step to leverage Docker cache
COPY package.json package-lock.json ./
ENV YOUTUBE_DL_SKIP_PYTHON_CHECK=1
RUN npm install

# Copy source code and build
COPY . .
# This script runs 'tsc' based on your package.json and tsconfig.json
RUN npm run build

# ------------------------------------
# 2. PRODUCTION STAGE: Runs the compiled JS
# ------------------------------------
FROM node:18-alpine AS production
WORKDIR /usr/src/app

# Copy only package files needed for runtime dependency check
COPY package.json package-lock.json ./
ENV YOUTUBE_DL_SKIP_PYTHON_CHECK=1
# Only install production dependencies
RUN npm install --only=production

# Copy the compiled JS output from the build stage
COPY --from=build /usr/src/app/dist ./dist

# Expose the application port
EXPOSE 3000

# Command to run the compiled application
CMD ["node", "dist/server.js"]