import serverless from 'serverless-http';
import { app } from '../../server';

interface NetlifyFunctionEvent {
  path?: string;
  rawUrl?: string;
  httpMethod?: string;
  headers?: Record<string, string | undefined>;
  multiValueHeaders?: Record<string, string[] | undefined>;
  queryStringParameters?: Record<string, string | undefined> | null;
  multiValueQueryStringParameters?: Record<string, string[] | undefined> | null;
  body?: string | null;
  isBase64Encoded?: boolean;
}

const serverlessHandler = serverless(app, {
  binary: ['image/*', 'audio/*'],
});

export const handler = async (
  event: NetlifyFunctionEvent,
  context: Record<string, unknown>
) => {
  const rawPath = event.path || '/';
  let normalized = rawPath.replace(/^\/\.netlify\/functions\/api/, '');
  if (!normalized.startsWith('/')) {
    normalized = `/${normalized}`;
  }
  if (!normalized.startsWith('/api')) {
    normalized = `/api${normalized === '/' ? '' : normalized}`;
  }

  return serverlessHandler(
    {
      ...event,
      path: normalized,
    },
    context
  );
};
