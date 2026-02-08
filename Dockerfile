# Use the official Puppeteer image (Matches your package.json version)
FROM ghcr.io/puppeteer/puppeteer:21.6.1

# Switch to root to install dependencies
USER root

# Set working directory
WORKDIR /usr/src/app

# Copy package files
COPY package*.json ./

# Install dependencies
# 1. Skip downloading Chrome (it's already in the base image)
# 2. Use 'npm ci' for a clean, fast install
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/google-chrome-stable

RUN npm ci

# Copy the rest of your application code
COPY . .

# Switch back to the secure non-root user provided by the image
USER pptruser

# Start the app
CMD ["node", "index.js"]
