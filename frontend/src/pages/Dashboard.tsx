import React from 'react';
import { CoverageMetrics, Project, TestCase, TestRun } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { Plus, ArrowRight, Play, ShieldCheck, FileCode2, Layers, CheckCircle2, AlertCircle, Sparkles } from 'lucide-react';

interface DashboardProps {
  projects: Project[];
  tests: TestCase[];
  runs: TestRun[];
  coverage: CoverageMetrics | null;
  activeProject: Project | null;
  onNavigate: (tab: any) => void;
  onOpenCreateModal: () => void;
  onOpenNewTestModal: () => void;
  onRunSuite: () => void;
  onLoadDemoData: () => void;
  loadingDemo: boolean;
}

export const Dashboard: React.FC<DashboardProps> = ({
  projects,
  tests,
  runs,
  coverage,
  activeProject,
  onNavigate,
  onOpenCreateModal,
  onOpenNewTestModal,
  onRunSuite,
  onLoadDemoData,
  loadingDemo,
}) => {
  const totalTests = tests.length;
  const passedTests = tests.filter((t) => t.status === 'passed').length;
  const failedTests = tests.filter((t) => t.status === 'failed').length;
  const needsReviewTests = tests.filter((t) => t.status === 'generated_needs_review').length;

  const functionalCount = tests.filter((t) => t.category === 'functional').length;
  const negativeCount = tests.filter((t) => t.category === 'negative').length;
  const edgeCount = tests.filter((t) => t.category === 'edge').length;
  const securityCount = tests.filter((t) => t.category === 'security').length;

  return (
    <div className="space-y-6 font-sans">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Overview</h1>
            {activeProject && (
              <span className="text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-0.5 rounded-full">
                {activeProject.name}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {activeProject?.description || 'Automated AI test generation, execution, and coverage analysis dashboard.'}
          </p>
        </div>

        <div className="flex items-center space-x-2.5">
          <button
            onClick={onRunSuite}
            disabled={tests.length === 0}
            className="flex items-center space-x-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium px-3.5 py-1.5 rounded-md transition-colors shadow-2xs"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run All Tests ({tests.length})</span>
          </button>
          <button
            onClick={onOpenNewTestModal}
            className="flex items-center space-x-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-medium px-3 py-1.5 rounded-md transition-colors shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5 text-slate-500" />
            <span>New Test Case</span>
          </button>
          <button
            onClick={onOpenCreateModal}
            className="flex items-center space-x-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-medium px-3 py-1.5 rounded-md transition-colors shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5 text-slate-500" />
            <span>New Workspace</span>
          </button>
        </div>
      </div>

      {/* Feature Showcase Banner */}
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-xl p-5 border border-slate-800 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-300">Live AI Automated Testing Active</span>
            </div>
            <h2 className="text-base font-bold text-white tracking-tight">
              Contract Testing, Edge Boundary Exploration & OWASP Security Probing
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Explore discovered endpoints, edit test payloads, verify JSON schemas, or trigger single and full suite executions with microsecond response telemetry.
            </p>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <button
              onClick={() => onNavigate('tests')}
              className="bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium px-3.5 py-2 rounded-lg transition-colors shadow-2xs flex items-center space-x-1.5"
            >
              <span>View Test Cases</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onNavigate('endpoints')}
              className="bg-white/10 hover:bg-white/20 text-white text-xs font-medium px-3.5 py-2 rounded-lg transition-colors border border-white/10"
            >
              API Endpoints
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div
          onClick={() => onNavigate('projects')}
          className="bg-white border border-slate-200 p-4.5 rounded-lg shadow-2xs hover:border-slate-300 cursor-pointer transition-all"
        >
          <div className="text-xs font-medium text-slate-500 mb-1 flex items-center justify-between">
            <span>Workspaces</span>
            <Layers className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight">{projects.length}</div>
          <div className="text-[11px] text-indigo-600 font-medium mt-1.5 flex items-center space-x-1">
            <span>Active: {activeProject?.name || 'None'}</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('tests')}
          className="bg-white border border-slate-200 p-4.5 rounded-lg shadow-2xs hover:border-slate-300 cursor-pointer transition-all"
        >
          <div className="text-xs font-medium text-slate-500 mb-1 flex items-center justify-between">
            <span>Test Cases</span>
            <FileCode2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight">{totalTests}</div>
          <div className="text-[11px] text-slate-500 mt-1.5 font-sans flex items-center space-x-2">
            <span className="text-emerald-600 font-medium">{passedTests} passed</span>
            <span>·</span>
            <span className="text-rose-600 font-medium">{failedTests} failed</span>
            <span>·</span>
            <span className="text-slate-500">{needsReviewTests} ready</span>
          </div>
        </div>

        <div
          onClick={() => onNavigate('coverage')}
          className="bg-white border border-slate-200 p-4.5 rounded-lg shadow-2xs hover:border-slate-300 cursor-pointer transition-all"
        >
          <div className="text-xs font-medium text-slate-500 mb-1 flex items-center justify-between">
            <span>Endpoint Coverage</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 font-mono tracking-tight">
            {coverage ? `${coverage.endpoint_coverage_pct}%` : '100%'}
          </div>
          <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2.5 overflow-hidden border border-slate-200">
            <div
              className="bg-indigo-600 h-1.5 rounded-full transition-all"
              style={{ width: `${coverage ? coverage.endpoint_coverage_pct : 100}%` }}
            ></div>
          </div>
        </div>

        <div
          onClick={() => onNavigate('runs')}
          className="bg-white border border-slate-200 p-4.5 rounded-lg shadow-2xs hover:border-slate-300 cursor-pointer transition-all"
        >
          <div className="text-xs font-medium text-slate-500 mb-1 flex items-center justify-between">
            <span>Test Runs</span>
            <Play className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-bold text-slate-900 tracking-tight">{runs.length}</div>
          <div className="text-[11px] text-slate-500 mt-1.5">Executed Suites & Logs</div>
        </div>
      </div>

      {/* Test Category Distribution */}
      <div className="bg-white border border-slate-200 rounded-lg p-4.5 shadow-2xs">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-slate-900 uppercase tracking-wider font-sans">
            Test Case Suite Distribution
          </h3>
          <span className="text-xs text-slate-500">{totalTests} total cases configured</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
            <div className="text-slate-500 text-[11px] font-medium mb-1">Functional & Contract</div>
            <div className="text-lg font-bold text-slate-900">{functionalCount}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Happy path & RFC validation</div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
            <div className="text-slate-500 text-[11px] font-medium mb-1">Negative Testing</div>
            <div className="text-lg font-bold text-slate-900">{negativeCount}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Error codes 400, 401, 404, 422</div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
            <div className="text-slate-500 text-[11px] font-medium mb-1">Edge Boundaries</div>
            <div className="text-lg font-bold text-slate-900">{edgeCount}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Limits, nulls, high payloads</div>
          </div>
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
            <div className="text-slate-500 text-[11px] font-medium mb-1">Security & OWASP</div>
            <div className="text-lg font-bold text-slate-900">{securityCount}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">Auth tampering & SQLi checks</div>
          </div>
        </div>
      </div>

      {/* Recent Runs Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
        <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider font-sans">Recent Test Runs</h3>
          <button
            onClick={() => onNavigate('runs')}
            className="text-xs text-indigo-600 hover:text-indigo-700 transition-colors flex items-center space-x-1 font-medium"
          >
            <span>View all runs</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>

        {runs.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs">
            No test runs recorded yet. Click "Run All Tests" above to execute tests.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 text-[11px] font-sans font-medium">
                <tr>
                  <th className="p-3">Run ID</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Total Tests</th>
                  <th className="p-3">Passed</th>
                  <th className="p-3">Failed</th>
                  <th className="p-3">Duration</th>
                  <th className="p-3">Executed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-sans text-xs">
                {runs.slice(0, 5).map((run) => (
                  <tr key={run.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-mono font-medium text-slate-900">#{run.id.substring(0, 8)}</td>
                    <td className="p-3">
                      <StatusBadge type="status" value={run.status} />
                    </td>
                    <td className="p-3 text-slate-700">{run.total_tests}</td>
                    <td className="p-3 text-emerald-600 font-medium">{run.passed}</td>
                    <td className="p-3 text-rose-600 font-medium">{run.failed}</td>
                    <td className="p-3 text-slate-500 font-mono">{run.duration_ms.toFixed(0)} ms</td>
                    <td className="p-3 text-slate-500 text-[11px]">{new Date(run.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
