import { handle, type Env } from './worker';

export default {
  fetch: (req: Request, env: Env) => handle(req, env),
};
