// SPDX-License-Identifier: Apache-2.0
// SPDX-FileCopyrightText: Copyright © 2026 clouatre-labs

import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://furet.sh',
  output: 'static',
  build: {
    format: 'file',
  },
});
