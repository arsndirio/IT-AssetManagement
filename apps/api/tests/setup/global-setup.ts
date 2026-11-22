import { resolveTestDatabaseUrl } from '../helpers/test-env-loader';

export async function setup() {
  // Guard dievaluasi paling awal sebelum file unit maupun integrasi dieksekusi
  resolveTestDatabaseUrl();
}
