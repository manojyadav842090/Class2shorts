import { handleApiRequest } from '../../_apiApp.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default function handler(req: unknown, res: unknown) {
  return handleApiRequest(req, res);
}
