# Use the official Playwright container base to perfectly run Playwright scripts flawlessly
FROM mcr.microsoft.com/playwright:v1.50.1-noble

WORKDIR /app

# Copy package configurations and install node modules
COPY package*.json ./
RUN npm install

# Copy application source code
COPY . .

# Build your TypeScript code
RUN npm run build

# Create necessary runtime directories
RUN mkdir -p artifacts

# Expose backend port
EXPOSE 4000

# Set environment string
ENV NODE_ENV=production

# Start Node API server
CMD ["node", "dist/server.js"]
