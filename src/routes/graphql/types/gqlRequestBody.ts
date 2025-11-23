export type GqlRequestBody = {
  query: string;
  variables?: Record<string, unknown>;
  operationName?: string;
};