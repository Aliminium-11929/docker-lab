# Use Node.js 18 Alpine as base image (small footprint)
FROM node:18-alpine

# Set working directory inside the container
WORKDIR /app

# Copy package.json first for layer caching
# Docker will only re-run npm install if package.json changes
COPY package.json .

# Install production dependencies only
RUN npm install --production

# Copy application source code
COPY src/ ./src/

# Expose the port the app listens on
EXPOSE 3000

# Start the application
CMD ["npm", "start"]
