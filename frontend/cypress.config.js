const { defineConfig } = require('cypress');

module.exports = defineConfig({
    e2e: {
        baseUrl: 'http://localhost:3000',
        env: {
            apiUrl: 'http://localhost:3010',
        },
        viewportWidth: 1440,
        viewportHeight: 900,
        video: false,
        defaultCommandTimeout: 8000,
        retries: { runMode: 1, openMode: 0 },
        specPattern: 'cypress/integration/**/*.spec.{js,jsx,ts,tsx}',
        supportFile: false,
        setupNodeEvents(on, config) {
            return config;
        },
    },
});
