// Spare Quotation suite: files run in parallel workers, tests inside one file stay sequential (shared login / audit markers).
import base from './playwright.config';
import { defineConfig } from '@playwright/test';
export default defineConfig({ ...base, fullyParallel: false, workers: 4, reporter: [['list']], projects: base.projects?.filter(p => p.name === 'chromium') });
