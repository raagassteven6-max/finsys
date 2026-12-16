import { defineConfig } from '@playwright/test';
export default defineConfig({testDir:'./tests/browser',use:{baseURL:'http://127.0.0.1:4173',headless:true},webServer:{command:'npx http-server . -p 4173 -c-1',url:'http://127.0.0.1:4173',reuseExistingServer:!process.env.CI},reporter:'list'});
