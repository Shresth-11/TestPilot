import {
  APISpec,
  APIEndpoint,
  CoverageMetrics,
  EvaluationScores,
  Project,
  TestCase,
  TestExecutionResult,
  TestRun,
} from '../types';
import {
  INITIAL_COVERAGE,
  INITIAL_ENDPOINTS,
  INITIAL_EVALUATIONS,
  INITIAL_PROJECTS,
  INITIAL_SPECS,
  INITIAL_TEST_CASES,
  INITIAL_TEST_RUNS,
} from './mockData';

const API_BASE = '/api';
const STORAGE_PREFIX = 'testpilot_store_';

// Helper to access persistent local storage with default fallback
function getLocal<T>(key: string, defaultValue: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + key);
    if (raw) return JSON.parse(raw);
  } catch (_) {}
  return defaultValue;
}

function setLocal<T>(key: string, value: T): void {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch (_) {}
}

// In-memory / LocalStorage state store for seamless offline/serverless demo experience
class DataStore {
  projects: Project[];
  specs: Record<string, APISpec[]>;
  endpoints: Record<string, APIEndpoint[]>;
  testCases: Record<string, TestCase[]>;
  testRuns: Record<string, TestRun[]>;
  evaluations: Record<string, EvaluationScores>;
  coverage: Record<string, CoverageMetrics>;

  constructor() {
    this.projects = getLocal('projects', INITIAL_PROJECTS);
    this.specs = getLocal('specs', INITIAL_SPECS);
    this.endpoints = getLocal('endpoints', INITIAL_ENDPOINTS);
    this.testCases = getLocal('testCases', INITIAL_TEST_CASES);
    this.testRuns = getLocal('testRuns', INITIAL_TEST_RUNS);
    this.evaluations = getLocal('evaluations', INITIAL_EVALUATIONS);
    this.coverage = getLocal('coverage', INITIAL_COVERAGE);

    // Save initial state if first run
    if (!localStorage.getItem(STORAGE_PREFIX + 'projects')) {
      this.persist();
    }
  }

  persist() {
    setLocal('projects', this.projects);
    setLocal('specs', this.specs);
    setLocal('endpoints', this.endpoints);
    setLocal('testCases', this.testCases);
    setLocal('testRuns', this.testRuns);
    setLocal('evaluations', this.evaluations);
    setLocal('coverage', this.coverage);
  }

  resetDemoData() {
    this.projects = [...INITIAL_PROJECTS];
    this.specs = { ...INITIAL_SPECS };
    this.endpoints = { ...INITIAL_ENDPOINTS };
    this.testCases = { ...INITIAL_TEST_CASES };
    this.testRuns = { ...INITIAL_TEST_RUNS };
    this.evaluations = { ...INITIAL_EVALUATIONS };
    this.coverage = { ...INITIAL_COVERAGE };
    this.persist();
  }
}

const store = new DataStore();

/** HTTP error returned by the backend (4xx/5xx with a JSON body). These are real errors and are shown to the user. */
export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** The backend could not be reached at all (no server, network down, static host without the API). */
class BackendUnavailableError extends Error {}

async function request<T>(endpoint: string, options?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...options?.headers,
      },
    });
  } catch (err) {
    throw new BackendUnavailableError(String(err));
  }

  const isJson = (res.headers.get('content-type') || '').includes('application/json');

  if (!res.ok) {
    // A gateway error or an HTML 404 page means there is no API behind this host.
    if (res.status === 502 || res.status === 503 || res.status === 504 || (!isJson && res.status === 404)) {
      throw new BackendUnavailableError(`Backend unavailable (HTTP ${res.status})`);
    }
    let message = `HTTP Error ${res.status}`;
    try {
      const errData = await res.json();
      message = errData.error?.message || errData.detail || message;
    } catch (_) {}
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) {
    return {} as T;
  }
  if (!isJson) {
    // e.g. a SPA host answering /api/* with index.html
    throw new BackendUnavailableError('Backend returned a non-JSON response');
  }

  return res.json();
}

/** True once a call has fallen back to the browser-only demo store. */
export let offlineDemoMode = false;

/**
 * Calls the real backend; only when the backend is unreachable does it fall back to the
 * browser-only demo store. Previously *every* error (including 404s and validation errors)
 * silently fell back to fabricated data, so the UI showed fake "passed" runs and projects
 * that never reached the server.
 */
async function remoteOr<T>(remote: () => Promise<T>, local: () => T | Promise<T>): Promise<T> {
  try {
    const result = await remote();
    offlineDemoMode = false;
    return result;
  } catch (err) {
    if (err instanceof BackendUnavailableError) {
      offlineDemoMode = true;
      return local();
    }
    throw err;
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function findLocalTest(testId: string): { test: TestCase; projectId: string } | null {
  for (const [pid, list] of Object.entries(store.testCases)) {
    const found = list.find((t) => t.id === testId);
    if (found) return { test: found, projectId: pid };
  }
  return null;
}

const EMPTY_COVERAGE: CoverageMetrics = {
  total_endpoints: 0,
  tested_endpoints: 0,
  endpoint_coverage_pct: 0,
  total_methods: 0,
  tested_methods: 0,
  method_coverage_pct: 0,
  total_parameters: 0,
  tested_parameters: 0,
  parameter_coverage_pct: 0,
  response_schema_coverage_pct: 0,
  negative_test_coverage_pct: 0,
};

/** Offline-demo execution. Results are clearly labelled as simulated and not always green. */
function simulateResult(tc: TestCase | undefined, testId: string): TestExecutionResult {
  const responseTime = Math.floor(25 + Math.random() * 60);
  const expected = tc?.expected_status_code || 200;
  return {
    test_id: testId,
    status: 'skipped',
    actual_status_code: undefined,
    expected_status_code: expected,
    response_time_ms: responseTime,
    response_headers: {},
    response_body: null,
    assertions_passed: 0,
    assertions_failed: 0,
    error: 'Simulated (offline demo): the backend is not reachable, so this request was not sent.',
    executed_at: new Date().toISOString(),
  };
}

export const api = {
  // Reset or reseed the browser-only demo data (offline mode)
  resetDemoData: async (): Promise<Project[]> => {
    store.resetDemoData();
    return remoteOr(() => request<Project[]>('/projects'), () => store.projects);
  },

  // Projects
  getProjects: async (): Promise<Project[]> =>
    remoteOr(
      () => request<Project[]>('/projects'),
      () => store.projects,
    ),

  getProject: async (id: string): Promise<Project> =>
    remoteOr(
      () => request<Project>(`/projects/${id}`),
      () => {
        const found = store.projects.find((p) => p.id === id);
        if (found) return found;
        throw new Error(`Project ${id} not found`);
      },
    ),

  createProject: async (data: { name: string; description?: string; base_url?: string }): Promise<Project> =>
    remoteOr(
      // Use the server's project (and its id). The old code returned a locally generated
      // "proj-..." id while posting in the background, so every later call 404'd.
      () => request<Project>('/projects', { method: 'POST', body: JSON.stringify(data) }),
      () => {
        const newProject: Project = {
          id: `proj-${Date.now().toString(36)}`,
          name: data.name,
          description: data.description,
          base_url: data.base_url || 'https://api.example.com',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        store.projects.unshift(newProject);
        store.specs[newProject.id] = [];
        store.testCases[newProject.id] = [];
        store.testRuns[newProject.id] = [];
        store.coverage[newProject.id] = { ...EMPTY_COVERAGE };
        store.persist();
        return newProject;
      },
    ),

  updateProject: async (id: string, updates: Partial<Project>): Promise<Project> =>
    remoteOr(
      () =>
        request<Project>(`/projects/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ name: updates.name, description: updates.description, base_url: updates.base_url }),
        }),
      () => {
        const idx = store.projects.findIndex((p) => p.id === id);
        if (idx === -1) throw new Error(`Project ${id} not found`);
        store.projects[idx] = { ...store.projects[idx], ...updates, updated_at: new Date().toISOString() };
        store.persist();
        return store.projects[idx];
      },
    ),

  deleteProject: async (id: string): Promise<void> =>
    remoteOr(
      () => request<void>(`/projects/${id}`, { method: 'DELETE' }),
      () => {
        store.projects = store.projects.filter((p) => p.id !== id);
        delete store.specs[id];
        delete store.testCases[id];
        delete store.testRuns[id];
        delete store.coverage[id];
        store.persist();
      },
    ),

  // Specs
  getProjectSpecs: async (projectId: string): Promise<APISpec[]> =>
    remoteOr(
      () => request<APISpec[]>(`/projects/${projectId}/specs`),
      () => store.specs[projectId] || [],
    ),

  uploadSpec: async (projectId: string, rawSpec: string, format: 'json' | 'yaml'): Promise<APISpec> =>
    remoteOr(
      // A malformed spec now shows the parser's 400 error instead of a fake "parsed" spec.
      () =>
        request<APISpec>(`/projects/${projectId}/specs`, {
          method: 'POST',
          body: JSON.stringify({ raw_spec: rawSpec, format }),
        }),
      () => {
        let parsedTitle = 'Uploaded API Specification';
        let endpointCount = 0;
        try {
          const parsed = JSON.parse(rawSpec);
          parsedTitle = parsed.info?.title || parsedTitle;
          endpointCount = Object.keys(parsed.paths || {}).length;
        } catch (_) {}

        const newSpec: APISpec = {
          id: `spec-${Date.now().toString(36)}`,
          project_id: projectId,
          title: parsedTitle,
          version: '1.0.0',
          spec_format: format,
          created_at: new Date().toISOString(),
          endpoint_count: endpointCount,
        };
        if (!store.specs[projectId]) store.specs[projectId] = [];
        store.specs[projectId].unshift(newSpec);
        store.persist();
        return newSpec;
      },
    ),

  // Endpoints
  getSpecEndpoints: async (specId: string): Promise<APIEndpoint[]> =>
    remoteOr(
      () => request<APIEndpoint[]>(`/specs/${specId}/endpoints`),
      () => store.endpoints[specId] || [],
    ),

  getEndpoint: async (endpointId: string): Promise<APIEndpoint> =>
    remoteOr(
      () => request<APIEndpoint>(`/endpoints/${endpointId}`),
      () => {
        for (const eps of Object.values(store.endpoints)) {
          const found = eps.find((e) => e.id === endpointId);
          if (found) return found;
        }
        throw new Error(`Endpoint ${endpointId} not found`);
      },
    ),

  // Test Generation
  generateEndpointTests: async (endpointId: string): Promise<TestCase[]> =>
    remoteOr(
      () => request<TestCase[]>(`/endpoints/${endpointId}/generate-tests`, { method: 'POST' }),
      () => {
        let endpoint: APIEndpoint | null = null;
        for (const eps of Object.values(store.endpoints)) {
          const found = eps.find((e) => e.id === endpointId);
          if (found) {
            endpoint = found;
            break;
          }
        }
        if (!endpoint) throw new Error('Endpoint not found');
        const pid = endpoint.project_id;
        const now = new Date().toISOString();
        const isWrite = ['POST', 'PUT', 'PATCH'].includes(endpoint.method.toUpperCase());
        const createdTests: TestCase[] = [
          {
            id: `tc-gen-${Date.now()}-1`,
            project_id: pid,
            endpoint_id: endpointId,
            name: `Validate success response for ${endpoint.method} ${endpoint.path}`,
            description: 'Offline demo test: functional contract check for the documented success response.',
            category: 'functional',
            method: endpoint.method,
            endpoint_path: endpoint.path,
            headers: { Accept: 'application/json' },
            query_params: {},
            path_params: {},
            body: isWrite ? { sample_field: 'valid_data' } : undefined,
            expected_status_code: endpoint.method.toUpperCase() === 'POST' ? 201 : 200,
            assertions: [
              { type: 'status_code', target: 'status', operator: 'equals', expected_value: endpoint.method.toUpperCase() === 'POST' ? 201 : 200 },
              { type: 'response_time_below', target: 'response_time_ms', operator: 'less_than', expected_value: 500 },
            ],
            priority: 'high',
            status: 'generated_needs_review',
            created_at: now,
            updated_at: now,
          },
          {
            id: `tc-gen-${Date.now()}-2`,
            project_id: pid,
            endpoint_id: endpointId,
            name: `Negative Test: Malformed Input on ${endpoint.path}`,
            description: 'Offline demo test: malformed input should be rejected with a 4xx error.',
            category: 'negative',
            method: endpoint.method,
            endpoint_path: endpoint.path,
            headers: { Accept: 'application/json' },
            query_params: { malformed_param: '@@invalid!!' },
            path_params: {},
            body: isWrite ? { invalid_type: 9999999 } : undefined,
            expected_status_code: 400,
            assertions: [{ type: 'status_code', target: 'status', operator: 'equals', expected_value: 400 }],
            priority: 'medium',
            status: 'generated_needs_review',
            created_at: now,
            updated_at: now,
          },
        ];
        if (!store.testCases[pid]) store.testCases[pid] = [];
        store.testCases[pid].push(...createdTests);
        endpoint.test_case_count = (endpoint.test_case_count || 0) + createdTests.length;
        store.persist();
        return createdTests;
      },
    ),

  generateSpecTests: async (specId: string): Promise<TestCase[]> =>
    remoteOr(
      () => request<TestCase[]>(`/specs/${specId}/generate-tests`, { method: 'POST' }),
      async () => {
        const allNew: TestCase[] = [];
        for (const ep of store.endpoints[specId] || []) {
          allNew.push(...(await api.generateEndpointTests(ep.id)));
        }
        return allNew;
      },
    ),

  // Test Cases
  getProjectTests: async (projectId: string): Promise<TestCase[]> =>
    remoteOr(
      () => request<TestCase[]>(`/projects/${projectId}/tests`),
      () => store.testCases[projectId] || [],
    ),

  getTest: async (testId: string): Promise<TestCase> =>
    remoteOr(
      () => request<TestCase>(`/tests/${testId}`),
      () => {
        const found = findLocalTest(testId);
        if (found) return found.test;
        throw new Error(`Test case ${testId} not found`);
      },
    ),

  createTest: async (projectId: string, testCaseData: Partial<TestCase>): Promise<TestCase> => {
    const expected = testCaseData.expected_status_code || 200;
    const payload = {
      name: testCaseData.name || 'Custom Test Case',
      description: testCaseData.description || 'User created test case',
      category: testCaseData.category || 'functional',
      method: (testCaseData.method || 'GET').toUpperCase(),
      endpoint: testCaseData.endpoint_path || '/',
      headers: testCaseData.headers || { 'Content-Type': 'application/json' },
      query_params: testCaseData.query_params || {},
      path_params: testCaseData.path_params || {},
      body: testCaseData.body ?? null,
      expected_status_code: expected,
      assertions: testCaseData.assertions || [
        { type: 'status_code', target: 'status', operator: 'equals', expected_value: expected },
      ],
      priority: testCaseData.priority || 'medium',
    };
    const endpointQuery = testCaseData.endpoint_id ? `?endpoint_id=${encodeURIComponent(testCaseData.endpoint_id)}` : '';
    return remoteOr(
      () => request<TestCase>(`/projects/${projectId}/tests${endpointQuery}`, { method: 'POST', body: JSON.stringify(payload) }),
      () => {
        const now = new Date().toISOString();
        const newTest: TestCase = {
          id: `tc-custom-${Date.now().toString(36)}`,
          project_id: projectId,
          endpoint_id: testCaseData.endpoint_id,
          name: payload.name,
          description: payload.description,
          category: payload.category,
          method: payload.method,
          endpoint_path: payload.endpoint,
          headers: payload.headers,
          query_params: payload.query_params,
          path_params: payload.path_params,
          body: testCaseData.body,
          expected_status_code: expected,
          assertions: payload.assertions,
          priority: payload.priority,
          status: 'validated',
          created_at: now,
          updated_at: now,
        };
        if (!store.testCases[projectId]) store.testCases[projectId] = [];
        store.testCases[projectId].unshift(newTest);
        store.persist();
        return newTest;
      },
    );
  },

  updateTest: async (testId: string, updates: Partial<TestCase>): Promise<TestCase> => {
    // Only send fields the backend accepts (it rejects nothing, but ids/timestamps are not editable).
    const { id: _id, project_id: _pid, created_at: _c, updated_at: _u, ...editable } = updates;
    return remoteOr(
      () => request<TestCase>(`/tests/${testId}`, { method: 'PUT', body: JSON.stringify(editable) }),
      () => {
        const found = findLocalTest(testId);
        if (!found) throw new Error(`Test case ${testId} not found`);
        const list = store.testCases[found.projectId];
        const idx = list.findIndex((t) => t.id === testId);
        list[idx] = { ...list[idx], ...updates, updated_at: new Date().toISOString() };
        store.persist();
        return list[idx];
      },
    );
  },

  deleteTest: async (testId: string): Promise<void> =>
    remoteOr(
      () => request<void>(`/tests/${testId}`, { method: 'DELETE' }),
      () => {
        for (const [pid, list] of Object.entries(store.testCases)) {
          store.testCases[pid] = list.filter((t) => t.id !== testId);
        }
        store.persist();
      },
    ),

  // Execution
  runSingleTest: async (testId: string): Promise<TestExecutionResult> =>
    remoteOr(
      () => request<TestExecutionResult>(`/tests/${testId}/run`, { method: 'POST' }),
      () => {
        const found = findLocalTest(testId);
        const result = simulateResult(found?.test, testId);
        if (found && store.testRuns[found.projectId]) {
          const now = new Date().toISOString();
          store.testRuns[found.projectId].unshift({
            id: `run-${Date.now().toString(36)}`,
            project_id: found.projectId,
            status: 'completed',
            total_tests: 1,
            passed: 0,
            failed: 0,
            skipped: 1,
            duration_ms: result.response_time_ms,
            started_at: now,
            completed_at: now,
            created_at: now,
            results: [result],
          });
        }
        store.persist();
        return result;
      },
    ),

  /**
   * Starts a suite run and waits for it to finish. The backend runs suites in the background
   * and answers 202 with a "pending" run; the old UI showed that pending run (0 ms, 0 results)
   * as if it were the finished result.
   */
  runProjectSuite: async (projectId: string, onProgress?: (run: TestRun) => void): Promise<TestRun> =>
    remoteOr(
      async () => {
        let run = await request<TestRun>(`/projects/${projectId}/run`, { method: 'POST' });
        const deadline = Date.now() + 5 * 60 * 1000;
        while ((run.status === 'pending' || run.status === 'running') && Date.now() < deadline) {
          onProgress?.(run);
          await sleep(1000);
          run = await request<TestRun>(`/runs/${run.id}`);
        }
        return run;
      },
      () => {
        const tests = store.testCases[projectId] || [];
        const results = tests.map((tc) => simulateResult(tc, tc.id));
        const now = new Date().toISOString();
        const newRun: TestRun = {
          id: `run-${Date.now().toString(36)}`,
          project_id: projectId,
          status: 'completed',
          total_tests: tests.length,
          passed: 0,
          failed: 0,
          skipped: tests.length,
          duration_ms: results.reduce((sum, r) => sum + r.response_time_ms, 0),
          started_at: now,
          completed_at: now,
          created_at: now,
          results,
        };
        if (!store.testRuns[projectId]) store.testRuns[projectId] = [];
        store.testRuns[projectId].unshift(newRun);
        store.persist();
        return newRun;
      },
    ),

  // Runs
  getProjectRuns: async (projectId: string): Promise<TestRun[]> =>
    remoteOr(
      () => request<TestRun[]>(`/projects/${projectId}/runs`),
      () => store.testRuns[projectId] || [],
    ),

  getRun: async (runId: string): Promise<TestRun> =>
    remoteOr(
      // Previously only looked in localStorage, so real runs never showed their results.
      () => request<TestRun>(`/runs/${runId}`),
      () => {
        for (const runs of Object.values(store.testRuns)) {
          const found = runs.find((r) => r.id === runId);
          if (found) return found;
        }
        throw new Error(`Test run ${runId} not found`);
      },
    ),

  // Evaluation & Coverage
  evaluateTest: async (testId: string): Promise<EvaluationScores> =>
    remoteOr(
      () => request<EvaluationScores>(`/tests/${testId}/evaluate`, { method: 'POST' }),
      () => {
        const existing = store.evaluations[testId];
        if (existing) return existing;
        throw new Error('Quality evaluation needs the backend, which is not reachable.');
      },
    ),

  getEvaluation: async (testId: string): Promise<EvaluationScores> =>
    remoteOr(
      () => request<EvaluationScores>(`/tests/${testId}/evaluation`),
      () => {
        const existing = store.evaluations[testId];
        if (existing) return existing;
        throw new Error('Quality evaluation needs the backend, which is not reachable.');
      },
    ),

  getCoverage: async (projectId: string): Promise<CoverageMetrics> =>
    remoteOr(
      () => request<CoverageMetrics>(`/projects/${projectId}/coverage`),
      () => store.coverage[projectId] || { ...EMPTY_COVERAGE },
    ),
};
