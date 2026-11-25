# ona-admin

The admin portal for Ona (Angular 21, client-side only). Read `CLAUDE.md` and `docs/BUILD-PLAN.md` first.

```bash
npm install
npm run codegen:local     # regenerate src/sdk/ona-api from the running ona-api (http://localhost:3000); src/sdk is not committed
npm start                 # http://localhost:4200, talks to the local API
npm run build:local | build:staging | build:prod
```
