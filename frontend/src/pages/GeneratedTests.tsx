import React, { useState } from 'react';
import { TestCase } from '../types';
import { StatusBadge } from '../components/StatusBadge';
import { Play, Edit3, Trash2, Plus, Search, Filter } from 'lucide-react';

interface GeneratedTestsProps {
  tests: TestCase[];
  onRunSingleTest: (testId: string) => void;
  onRunSuite: () => void;
  onDeleteTest: (testId: string) => void;
  onSelectTest: (test: TestCase) => void;
  onOpenNewTestModal: () => void;
  onEditTest: (test: TestCase) => void;
}

export const GeneratedTests: React.FC<GeneratedTestsProps> = ({
  tests,
  onRunSingleTest,
  onRunSuite,
  onDeleteTest,
  onSelectTest,
  onOpenNewTestModal,
  onEditTest,
}) => {
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [runningId, setRunningId] = useState<string | null>(null);

  const filteredTests = tests.filter((t) => {
    const matchesCategory = categoryFilter === 'all' || t.category.toLowerCase() === categoryFilter.toLowerCase();
    const matchesStatus = statusFilter === 'all' || t.status.toLowerCase() === statusFilter.toLowerCase();
    const matchesSearch =
      searchQuery === '' ||
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.endpoint_path.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.description || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesStatus && matchesSearch;
  });

  const handleRun = async (testId: string) => {
    setRunningId(testId);
    try {
      await onRunSingleTest(testId);
    } finally {
      setTimeout(() => setRunningId(null), 300);
    }
  };

  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Test Cases & Automation</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Review, edit, create, and execute automated AI test cases against active API endpoints.
          </p>
        </div>
        <div className="flex items-center space-x-2.5">
          <button
            onClick={onOpenNewTestModal}
            className="flex items-center space-x-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-medium px-3.5 py-1.5 rounded-md transition-colors shadow-2xs"
          >
            <Plus className="w-3.5 h-3.5 text-slate-500" />
            <span>New Test Case</span>
          </button>
          <button
            onClick={onRunSuite}
            disabled={tests.length === 0}
            className="flex items-center space-x-1.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-xs font-medium px-3.5 py-1.5 rounded-md transition-colors shadow-2xs"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Run All Tests ({tests.length})</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 border border-slate-200 rounded-lg text-xs font-sans shadow-2xs">
        <div className="flex items-center space-x-2 bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 w-72">
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Search test name or endpoint..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-transparent text-xs text-slate-900 focus:outline-none w-full font-sans placeholder-slate-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center space-x-1.5">
            <span className="text-slate-500 font-medium mr-1 uppercase text-[11px]">Category:</span>
            {['all', 'functional', 'negative', 'edge', 'security'].map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-2.5 py-1 rounded-md capitalize font-medium transition-colors ${
                  categoryFilter === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex items-center space-x-1.5 border-l border-slate-200 pl-3">
            <span className="text-slate-500 font-medium uppercase text-[11px]">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-50 text-slate-800 border border-slate-300 rounded-md px-2.5 py-1 text-xs focus:outline-none focus:ring-1 focus:ring-slate-400 cursor-pointer font-medium"
            >
              <option value="all">All Statuses</option>
              <option value="validated">Validated</option>
              <option value="passed">Passed</option>
              <option value="failed">Failed</option>
              <option value="generated_needs_review">Needs Review</option>
            </select>
          </div>
        </div>
      </div>

      {/* Test Cases Table */}
      {tests.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-slate-500 text-xs shadow-2xs space-y-2">
          <div>No test cases found in this workspace.</div>
          <button
            onClick={onOpenNewTestModal}
            className="text-indigo-600 font-medium hover:underline text-xs"
          >
            + Click here to create a test case
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 text-[11px] font-sans font-medium">
                <tr>
                  <th className="p-3">Test Title</th>
                  <th className="p-3">Category</th>
                  <th className="p-3">Method & Path</th>
                  <th className="p-3">Expected Code</th>
                  <th className="p-3">Priority</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTests.map((tc) => {
                  const isRunning = runningId === tc.id;
                  return (
                    <tr key={tc.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3">
                        <button
                          onClick={() => onSelectTest(tc)}
                          className="font-medium text-slate-900 hover:text-indigo-600 text-left transition-colors block text-xs"
                        >
                          {tc.name}
                        </button>
                        <span className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{tc.description}</span>
                      </td>
                      <td className="p-3">
                        <StatusBadge type="category" value={tc.category} />
                      </td>
                      <td className="p-3 font-mono">
                        <div className="flex items-center space-x-2">
                          <StatusBadge type="method" value={tc.method} />
                          <span className="text-slate-800 font-medium">{tc.endpoint_path}</span>
                        </div>
                      </td>
                      <td className="p-3 font-mono text-slate-800 font-semibold">{tc.expected_status_code}</td>
                      <td className="p-3">
                        <StatusBadge type="priority" value={tc.priority} />
                      </td>
                      <td className="p-3">
                        <StatusBadge type="status" value={tc.status} />
                      </td>
                      <td className="p-3 text-right font-sans">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => handleRun(tc.id)}
                            disabled={isRunning}
                            className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-[11px] px-2.5 py-1 rounded-md transition-colors flex items-center space-x-1 font-medium shadow-2xs disabled:opacity-50"
                            title="Execute single test"
                          >
                            <Play className="w-3 h-3 text-slate-600" />
                            <span>{isRunning ? 'Running...' : 'Run'}</span>
                          </button>
                          <button
                            onClick={() => onEditTest(tc)}
                            className="text-slate-500 hover:text-indigo-600 p-1.5 rounded hover:bg-slate-100 transition-colors"
                            title="Edit Test Case"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteTest(tc.id)}
                            className="text-slate-400 hover:text-rose-600 p-1.5 rounded hover:bg-slate-100 transition-colors"
                            title="Delete Test Case"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
