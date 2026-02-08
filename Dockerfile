# Use the official Puppeteer image
FROM ghcr.io/puppeteer/puppeteer:21.6.1

# Switch to root to install dependencies
USER root

# Set working directory
WORKDIR /usr/src/app

# Copy package files
COPY package*.json ./

# Install dependencies
# Changed from 'npm ci' to 'npm install' because you don't have a package-lock.json yet
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/google-chrome-stable

RUN npm install

# Copy the rest of your application code
COPY . .

# Switch back to the secure non-root user provided by the image
USER pptruser

# Start the app
CMD ["node", "index.js"]
