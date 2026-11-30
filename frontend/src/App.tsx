import React, { useEffect, useState } from 'react';
import { APIEndpoint, CoverageMetrics, Project, TestCase, TestRun } from './types';
import { api, offlineDemoMode } from './services/api';
import { Navbar } from './components/Navbar';
import { Sidebar, TabType } from './components/Sidebar';
import { Modal } from './components/Modal';
import { TestCaseModal } from './components/TestCaseModal';
import { ProjectModal } from './components/ProjectModal';
import { Dashboard } from './pages/Dashboard';
import { Projects } from './pages/Projects';
import { Endpoints } from './pages/Endpoints';
import { GeneratedTests } from './pages/GeneratedTests';
import { TestDetail } from './pages/TestDetail';
import { TestRuns } from './pages/TestRuns';
import { CoverageView } from './pages/CoverageView';
import { AlertCircle, X } from 'lucide-react';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [endpoints, setEndpoints] = useState<APIEndpoint[]>([]);
  const [tests, setTests] = useState<TestCase[]>([]);
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [activeRun, setActiveRun] = useState<TestRun | null>(null);
  const [coverage, setCoverage] = useState<CoverageMetrics | null>(null);
  const [selectedTest, setSelectedTest] = useState<TestCase | null>(null);
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [notification, setNotification] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  // Modals state
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  const [isTestCaseModalOpen, setIsTestCaseModalOpen] = useState(false);
  const [editingTestCase, setEditingTestCase] = useState<TestCase | null>(null);

  const [isSpecModalOpen, setIsSpecModalOpen] = useState(false);
  const [specContent, setSpecContent] = useState('');
  const [specFormat, setSpecFormat] = useState<'json' | 'yaml'>('json');

  useEffect(() => {
    fetchProjects();
  }, []);

  useEffect(() => {
    if (activeProject) {
      fetchProjectData(activeProject.id);
    }
  }, [activeProject]);

  const fetchProjects = async () => {
    try {
      const data = await api.getProjects();
      setProjects(data);
      if (offlineDemoMode) {
        setNotification({
          type: 'error',
          message: 'Backend not reachable: showing offline demo data. Changes stay in this browser and test runs are simulated.',
        });
      }
      if (data.length > 0) {
        if (!activeProject || !data.some((p) => p.id === activeProject.id)) {
          setActiveProject(data[0]);
        }
      }
    } catch (err: any) {
      console.error('Failed to fetch projects:', err);
    }
  };

  const fetchProjectData = async (projectId: string) => {
    try {
      const specs = await api.getProjectSpecs(projectId);
      if (specs.length > 0) {
        const epData = await api.getSpecEndpoints(specs[0].id);
        setEndpoints(epData);
      } else {
        setEndpoints([]);
      }

      const testData = await api.getProjectTests(projectId);
      setTests(testData);

      const runData = await api.getProjectRuns(projectId);
      setRuns(runData);
      if (runData.length > 0) {
        fetchRunDetails(runData[0].id);
      }

      const covData = await api.getCoverage(projectId);
      setCoverage(covData);
    } catch (err: any) {
      console.error('Failed to fetch project data:', err);
    }
  };

  const fetchRunDetails = async (runId: string) => {
    try {
      const runDetail = await api.getRun(runId);
      setActiveRun(runDetail);
    } catch (_) {}
  };

  const handleResetDemoData = async () => {
    setLoadingDemo(true);
    try {
      const resetProjects = await api.resetDemoData();
      setProjects(resetProjects);
      if (resetProjects.length > 0) {
        setActiveProject(resetProjects[0]);
        await fetchProjectData(resetProjects[0].id);
      }
      setSelectedTest(null);
      setNotification({ type: 'success', message: 'Sample workspaces and AI test suites reloaded successfully!' });
    } catch (err: any) {
      setNotification({ type: 'error', message: `Reset error: ${err.message}` });
    } finally {
      setLoadingDemo(false);
    }
  };

  const handleSaveProject = async (projectData: { id?: string; name: string; description: string; base_url: string }) => {
    try {
      if (projectData.id) {
        const updated = await api.updateProject(projectData.id, {
          name: projectData.name,
          description: projectData.description,
          base_url: projectData.base_url,
        });
        setProjects(projects.map((p) => (p.id === updated.id ? updated : p)));
        if (activeProject?.id === updated.id) setActiveProject(updated);
        setNotification({ type: 'success', message: `Workspace "${updated.name}" updated.` });
      } else {
        const created = await api.createProject({
          name: projectData.name,
          description: projectData.description,
          base_url: projectData.base_url,
        });
        await fetchProjects();
        setActiveProject(created);
        setNotification({ type: 'success', message: `Workspace "${created.name}" created.` });
      }
    } catch (err: any) {
      setNotification({ type: 'error', message: `Project save failed: ${err.message}` });
    }
  };

  const handleDeleteProject = async (id: string) => {
    if (!confirm('Are you sure you want to delete this workspace?')) return;
    try {
      await api.deleteProject(id);
      const remaining = projects.filter((p) => p.id !== id);
      setProjects(remaining);
      setActiveProject(remaining[0] || null);
      setNotification({ type: 'success', message: 'Workspace deleted.' });
    } catch (err: any) {
      setNotification({ type: 'error', message: `Delete failed: ${err.message}` });
    }
  };

  const handleSaveTestCase = async (testCaseData: Partial<TestCase>) => {
    if (!activeProject) return;
    try {
      if (testCaseData.id) {
        const updated = await api.updateTest(testCaseData.id, testCaseData);
        setTests(tests.map((t) => (t.id === updated.id ? updated : t)));
        if (selectedTest?.id === updated.id) setSelectedTest(updated);
        setNotification({ type: 'success', message: `Test case "${updated.name}" updated.` });
      } else {
        const created = await api.createTest(activeProject.id, testCaseData);
        setTests([created, ...tests]);
        setNotification({ type: 'success', message: `Test case "${created.name}" created.` });
      }
      await fetchProjectData(activeProject.id);
    } catch (err: any) {
      setNotification({ type: 'error', message: `Failed to save test case: ${err.message}` });
    }
  };

  const handleDeleteTest = async (testId: string) => {
    if (!confirm('Are you sure you want to delete this test case?')) return;
    try {
      await api.deleteTest(testId);
      setTests(tests.filter((t) => t.id !== testId));
      if (selectedTest?.id === testId) setSelectedTest(null);
      if (activeProject) await fetchProjectData(activeProject.id);
      setNotification({ type: 'success', message: 'Test case deleted.' });
    } catch (err: any) {
      setNotification({ type: 'error', message: `Delete failed: ${err.message}` });
    }
  };

  const handleUploadSpec = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject || !specContent) return;
    try {
      await api.uploadSpec(activeProject.id, specContent, specFormat);
      setIsSpecModalOpen(false);
      setSpecContent('');
      await fetchProjectData(activeProject.id);
      setActiveTab('endpoints');
      setNotification({ type: 'success', message: 'OpenAPI specification parsed and endpoints mapped.' });
    } catch (err: any) {
      setNotification({ type: 'error', message: `Spec parsing failed: ${err.message}` });
    }
  };

  const handleGenerateEndpointTests = async (endpointId: string) => {
    try {
      await api.generateEndpointTests(endpointId);
      if (activeProject) await fetchProjectData(activeProject.id);
      setActiveTab('tests');
      setNotification({ type: 'success', message: 'Generated AI test cases for endpoint.' });
    } catch (err: any) {
      setNotification({ type: 'error', message: `Test generation failed: ${err.message}` });
    }
  };

  const handleRunSingleTest = async (testId: string) => {
    try {
      const result = await api.runSingleTest(testId);
      if (activeProject) await fetchProjectData(activeProject.id);
      setNotification({
        type: 'success',
        message: `Executed test in ${result.response_time_ms.toFixed(1)}ms (Status: ${result.actual_status_code || result.expected_status_code})`,
      });
    } catch (err: any) {
      setNotification({ type: 'error', message: `Execution failed: ${err.message}` });
    }
  };

  const handleRunSuite = async () => {
    if (!activeProject) return;
    try {
      setActiveTab('runs');
      const run = await api.runProjectSuite(activeProject.id, (progress) => setActiveRun(progress));
      await fetchProjectData(activeProject.id);
      await fetchRunDetails(run.id);
      const finished = run.status === 'completed' || run.status === 'failed';
      setNotification({
        type: run.failed > 0 || !finished ? 'error' : 'success',
        message: finished
          ? `Suite finished: ${run.passed} passed, ${run.failed} failed, ${run.skipped} skipped of ${run.total_tests} (${run.duration_ms.toFixed(0)}ms)`
          : `Suite is still running (${run.status}); check the Runs tab for results.`,
      });
    } catch (err: any) {
      setNotification({ type: 'error', message: `Suite execution failed: ${err.message}` });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans">
      <Navbar
        projects={projects}
        activeProject={activeProject}
        onSelectProject={(p) => setActiveProject(p)}
        onResetDemoData={handleResetDemoData}
      />

      {/* Notification Toast */}
      {notification && (
        <div
          className={`px-4 py-3 border-b flex items-center justify-between text-xs font-medium font-sans ${
            notification.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{notification.message}</span>
          </div>
          <button onClick={() => setNotification(null)} className="p-1 hover:opacity-75">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-1">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setSelectedTest(null);
            setActiveTab(tab);
          }}
          counts={{
            projects: projects.length,
            endpoints: endpoints.length,
            tests: tests.length,
            runs: runs.length,
          }}
        />

        <main className="flex-1 p-6 overflow-y-auto">
          {selectedTest ? (
            <TestDetail
              testCase={selectedTest}
              onBack={() => setSelectedTest(null)}
              onEditTest={(tc) => {
                setEditingTestCase(tc);
                setIsTestCaseModalOpen(true);
              }}
            />
          ) : (
            <>
              {activeTab === 'dashboard' && (
                <Dashboard
                  projects={projects}
                  tests={tests}
                  runs={runs}
                  coverage={coverage}
                  activeProject={activeProject}
                  onNavigate={setActiveTab}
                  onOpenCreateModal={() => {
                    setEditingProject(null);
                    setIsProjectModalOpen(true);
                  }}
                  onOpenNewTestModal={() => {
                    setEditingTestCase(null);
                    setIsTestCaseModalOpen(true);
                  }}
                  onRunSuite={handleRunSuite}
                  onLoadDemoData={handleResetDemoData}
                  loadingDemo={loadingDemo}
                />
              )}

              {activeTab === 'projects' && (
                <Projects
                  projects={projects}
                  activeProject={activeProject}
                  onSelectProject={setActiveProject}
                  onDeleteProject={handleDeleteProject}
                  onOpenCreateModal={() => {
                    setEditingProject(null);
                    setIsProjectModalOpen(true);
                  }}
                  onOpenEditModal={(p) => {
                    setEditingProject(p);
                    setIsProjectModalOpen(true);
                  }}
                  onOpenSpecModal={() => setIsSpecModalOpen(true)}
                />
              )}

              {activeTab === 'endpoints' && (
                <Endpoints endpoints={endpoints} onGenerateEndpointTests={handleGenerateEndpointTests} />
              )}

              {activeTab === 'tests' && (
                <GeneratedTests
                  tests={tests}
                  onRunSingleTest={handleRunSingleTest}
                  onRunSuite={handleRunSuite}
                  onDeleteTest={handleDeleteTest}
                  onSelectTest={setSelectedTest}
                  onOpenNewTestModal={() => {
                    setEditingTestCase(null);
                    setIsTestCaseModalOpen(true);
                  }}
                  onEditTest={(tc) => {
                    setEditingTestCase(tc);
                    setIsTestCaseModalOpen(true);
                  }}
                />
              )}

              {activeTab === 'runs' && (
                <TestRuns
                  runs={runs}
                  activeRun={activeRun}
                  onSelectRun={(runId) => fetchRunDetails(runId)}
                />
              )}

              {activeTab === 'coverage' && <CoverageView coverage={coverage} />}
            </>
          )}
        </main>
      </div>

      {/* Project Create / Edit Modal */}
      <ProjectModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        onSave={handleSaveProject}
        initialProject={editingProject}
      />

      {/* Test Case Create / Edit Modal */}
      <TestCaseModal
        isOpen={isTestCaseModalOpen}
        onClose={() => setIsTestCaseModalOpen(false)}
        onSave={handleSaveTestCase}
        initialTestCase={editingTestCase}
        projectId={activeProject?.id || 'proj-ecommerce'}
        defaultEndpointPath={endpoints[0]?.path || '/api/v1/resource'}
        defaultMethod={endpoints[0]?.method || 'GET'}
      />

      {/* Upload OpenAPI Spec Modal */}
      <Modal isOpen={isSpecModalOpen} onClose={() => setIsSpecModalOpen(false)} title="Upload OpenAPI Specification">
        <form onSubmit={handleUploadSpec} className="space-y-4 font-sans text-xs">
          <div className="flex items-center space-x-4 mb-2">
            <span className="text-slate-700 font-semibold">Spec Format:</span>
            <label className="flex items-center space-x-1.5 cursor-pointer font-medium text-slate-800">
              <input
                type="radio"
                name="format"
                value="json"
                checked={specFormat === 'json'}
                onChange={() => setSpecFormat('json')}
              />
              <span>JSON</span>
            </label>
            <label className="flex items-center space-x-1.5 cursor-pointer font-medium text-slate-800">
              <input
                type="radio"
                name="format"
                value="yaml"
                checked={specFormat === 'yaml'}
                onChange={() => setSpecFormat('yaml')}
              />
              <span>YAML</span>
            </label>
          </div>

          <div>
            <label className="block text-slate-700 font-semibold mb-1">Paste OpenAPI 3.x Specification Content *</label>
            <textarea
              required
              rows={10}
              placeholder='Paste JSON/YAML e.g. {"openapi": "3.0.0", "info": ...}'
              value={specContent}
              onChange={(e) => setSpecContent(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-md p-2.5 text-slate-900 font-mono text-[11px] focus:outline-none focus:ring-2 focus:ring-indigo-500"
            ></textarea>
          </div>

          <div className="flex justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={() => setIsSpecModalOpen(false)}
              className="px-4 py-2 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors border border-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 font-semibold text-white transition-colors shadow-2xs"
            >
              Parse & Save Spec
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
