# verify/walkthrough/Dockerfile — the browser and the three libraries the harness uses. Built with a network, run without one.
ARG PLAYWRIGHT=1.66.1
FROM mcr.microsoft.com/playwright:v${PLAYWRIGHT}-noble
ARG PLAYWRIGHT=1.66.1
WORKDIR /node
RUN npm install --no-audit --no-fund --no-save @playwright/test@${PLAYWRIGHT} @axe-core/playwright yaml
