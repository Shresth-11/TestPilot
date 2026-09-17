import React, { useState, useEffect } from 'react';
import { Assertion, TestCase } from '../types';
import { Modal } from './Modal';
import { Plus, Trash2, Code2, AlertCircle } from 'lucide-react';

interface TestCaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (testCaseData: Partial<TestCase>) => void;
  initialTestCase?: TestCase | null;
  projectId: string;
  defaultEndpointPath?: string;
  defaultMethod?: string;
}

export const TestCaseModal: React.FC<TestCaseModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialTestCase,
  projectId,
  defaultEndpointPath = '/api/v1/resource',
  defaultMethod = 'GET',
}) => {
  const isEditing = !!initialTestCase;

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<'functional' | 'negative' | 'edge' | 'security' | 'ui'>('functional');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [status, setStatus] = useState<'generated_needs_review' | 'validated' | 'passed' | 'failed'>('validated');
  const [method, setMethod] = useState('GET');
  const [endpointPath, setEndpointPath] = useState('');
  const [expectedStatusCode, setExpectedStatusCode] = useState(200);

  const [headersJson, setHeadersJson] = useState('{\n  "Content-Type": "application/json"\n}');
  const [queryParamsJson, setQueryParamsJson] = useState('{}');
  const [pathParamsJson, setPathParamsJson] = useState('{}');
  const [bodyJson, setBodyJson] = useState('');
  const [assertions, setAssertions] = useState<Assertion[]>([
    { type: 'status_code', target: 'status', operator: 'equals', expected_value: 200 },
  ]);
  const [jsonError, setJsonError] = useState<string | null>(null);

  useEffect(() => {
    if (initialTestCase) {
      setName(initialTestCase.name);
      setDescription(initialTestCase.description || '');
      setCategory(initialTestCase.category);
      setPriority(initialTestCase.priority);
      setStatus(initialTestCase.status);
      setMethod(initialTestCase.method);
      setEndpointPath(initialTestCase.endpoint_path);
      setExpectedStatusCode(initialTestCase.expected_status_code);
      setHeadersJson(JSON.stringify(initialTestCase.headers || {}, null, 2));
      setQueryParamsJson(JSON.stringify(initialTestCase.query_params || {}, null, 2));
      setPathParamsJson(JSON.stringify(initialTestCase.path_params || {}, null, 2));
      setBodyJson(initialTestCase.body ? JSON.stringify(initialTestCase.body, null, 2) : '');
      setAssertions(initialTestCase.assertions && initialTestCase.assertions.length > 0 ? initialTestCase.assertions : [
        { type: 'status_code', target: 'status', operator: 'equals', expected_value: initialTestCase.expected_status_code || 200 },
      ]);
    } else {
      setName('Verify Endpoint Response');
      setDescription('Automated test validating payload contract and HTTP status code.');
      setCategory('functional');
      setPriority('medium');
      setStatus('validated');
      setMethod(defaultMethod);
      setEndpointPath(defaultEndpointPath);
      setExpectedStatusCode(defaultMethod === 'POST' ? 201 : 200);
      setHeadersJson('{\n  "Content-Type": "application/json"\n}');
      setQueryParamsJson('{}');
      setPathParamsJson('{}');
      setBodyJson(defaultMethod === 'POST' || defaultMethod === 'PUT' ? '{\n  "name": "Sample Item",\n  "value": 100\n}' : '');
      setAssertions([
        { type: 'status_code', target: 'status', operator: 'equals', expected_value: defaultMethod === 'POST' ? 201 : 200 },
        { type: 'response_time_below', target: 'response_time_ms', operator: 'less_than', expected_value: 500 },
      ]);
    }
    setJsonError(null);
  }, [initialTestCase, isOpen, defaultEndpointPath, defaultMethod]);

  const handleAddAssertion = () => {
    setAssertions([
      ...assertions,
      { type: 'json_field_exists', target: 'data', operator: 'exists', expected_value: true },
    ]);
  };

  const handleRemoveAssertion = (index: number) => {
    setAssertions(assertions.filter((_, i) => i !== index));
  };

  const handleUpdateAssertion = (index: number, field: keyof Assertion, val: any) => {
    const updated = [...assertions];
    updated[index] = { ...updated[index], [field]: val };
    setAssertions(updated);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setJsonError(null);

    let parsedHeaders = {};
    let parsedQueryParams = {};
    let parsedPathParams = {};
    let parsedBody = undefined;

    try {
      if (headersJson.trim()) parsedHeaders = JSON.parse(headersJson);
    } catch (err: any) {
      setJsonError(`Invalid JSON in Headers: ${err.message}`);
      return;
    }

    try {
      if (queryParamsJson.trim()) parsedQueryParams = JSON.parse(queryParamsJson);
    } catch (err: any) {
      setJsonError(`Invalid JSON in Query Params: ${err.message}`);
      return;
    }

    try {
      if (pathParamsJson.trim()) parsedPathParams = JSON.parse(pathParamsJson);
    } catch (err: any) {
      setJsonError(`Invalid JSON in Path Params: ${err.message}`);
      return;
    }

    try {
      if (bodyJson.trim()) parsedBody = JSON.parse(bodyJson);
    } catch (err: any) {
      setJsonError(`Invalid JSON in Request Body: ${err.message}`);
      return;
    }

    const testCaseData: Partial<TestCase> = {
      project_id: projectId,
      name,
      description,
      category,
      priority,
      status,
      method,
      endpoint_path: endpointPath,
      expected_status_code: Number(expectedStatusCode),
      headers: parsedHeaders,
      query_params: parsedQueryParams,
      path_params: parsedPathParams,
      body: parsedBody,
      assertions,
      updated_at: new Date().toISOString(),
    };

    if (initialTestCase?.id) {
      testCaseData.id = initialTestCase.id;
    }

    onSave(testCaseData);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? `Edit Test Case: ${initialTestCase.name}` : 'Create New Test Case'}
    >
      <form onSubmit={handleSubmit} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1 text-xs font-sans">
        {jsonError && (
          <div className="flex items-center space-x-2 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-md">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span className="font-medium">{jsonError}</span>
          </div>
        )}

        {/* Title & Description */}
        <div className="space-y-3">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Test Case Title *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Verify User Login with Valid Password"
              className="w-full bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-500 font-medium"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the test intent, precondition, and assertion logic..."
              className="w-full bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-500"
            />
          </div>
        </div>

        {/* Metadata Controls */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-slate-500 capitalize"
            >
              <option value="functional">Functional</option>
              <option value="negative">Negative</option>
              <option value="edge">Edge</option>
              <option value="security">Security</option>
              <option value="ui">Contract / UI</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-slate-500 capitalize"
            >
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as any)}
              className="w-full bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-slate-500"
            >
              <option value="validated">Validated</option>
              <option value="passed">Passed</option>
              <option value="failed">Failed</option>
              <option value="generated_needs_review">Needs Review</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Expected Status</label>
            <input
              type="number"
              value={expectedStatusCode}
              onChange={(e) => setExpectedStatusCode(Number(e.target.value))}
              className="w-full bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5 text-xs font-mono font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-500"
            />
          </div>
        </div>

        {/* HTTP Method & Endpoint */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block font-medium text-slate-700 mb-1">HTTP Method</label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5 text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-500"
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
              <option value="PUT">PUT</option>
              <option value="DELETE">DELETE</option>
              <option value="PATCH">PATCH</option>
            </select>
          </div>

          <div className="col-span-2">
            <label className="block font-medium text-slate-700 mb-1">Endpoint Path *</label>
            <input
              type="text"
              required
              value={endpointPath}
              onChange={(e) => setEndpointPath(e.target.value)}
              placeholder="/api/v1/resource/{id}"
              className="w-full bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5 text-xs font-mono font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-500"
            />
          </div>
        </div>

        {/* Headers & Query JSON */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block font-medium text-slate-700 mb-1 flex items-center justify-between">
              <span>Headers (JSON)</span>
              <Code2 className="w-3.5 h-3.5 text-slate-400" />
            </label>
            <textarea
              rows={3}
              value={headersJson}
              onChange={(e) => setHeadersJson(e.target.value)}
              className="w-full bg-slate-900 text-slate-100 font-mono text-[11px] p-2.5 rounded-md border border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-400"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1 flex items-center justify-between">
              <span>Query Parameters (JSON)</span>
              <Code2 className="w-3.5 h-3.5 text-slate-400" />
            </label>
            <textarea
              rows={3}
              value={queryParamsJson}
              onChange={(e) => setQueryParamsJson(e.target.value)}
              className="w-full bg-slate-900 text-slate-100 font-mono text-[11px] p-2.5 rounded-md border border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-400"
            />
          </div>
        </div>

        {/* Request Body */}
        {(method === 'POST' || method === 'PUT' || method === 'PATCH') && (
          <div>
            <label className="block font-medium text-slate-700 mb-1 flex items-center justify-between">
              <span>Request Body (JSON)</span>
              <Code2 className="w-3.5 h-3.5 text-slate-400" />
            </label>
            <textarea
              rows={4}
              value={bodyJson}
              onChange={(e) => setBodyJson(e.target.value)}
              placeholder="{\n  &quot;key&quot;: &quot;value&quot;\n}"
              className="w-full bg-slate-900 text-slate-100 font-mono text-[11px] p-2.5 rounded-md border border-slate-800 focus:outline-none focus:ring-1 focus:ring-slate-400"
            />
          </div>
        )}

        {/* Assertions Builder */}
        <div className="border-t border-slate-200 pt-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="font-semibold text-slate-900 uppercase text-[11px] tracking-wider">
              Assertions ({assertions.length})
            </label>
            <button
              type="button"
              onClick={handleAddAssertion}
              className="flex items-center space-x-1 text-indigo-600 hover:text-indigo-800 font-medium text-xs bg-indigo-50 px-2 py-1 rounded border border-indigo-200 transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>Add Assertion</span>
            </button>
          </div>

          <div className="space-y-2">
            {assertions.map((a, idx) => (
              <div key={idx} className="flex items-center space-x-2 bg-slate-50 p-2 rounded-md border border-slate-200">
                <select
                  value={a.type}
                  onChange={(e) => handleUpdateAssertion(idx, 'type', e.target.value)}
                  className="bg-white border border-slate-300 rounded px-2 py-1 text-xs font-medium text-slate-800"
                >
                  <option value="status_code">Status Code</option>
                  <option value="json_field_equals">JSON Equals</option>
                  <option value="json_field_exists">JSON Field Exists</option>
                  <option value="response_time_below">Response Time Below (ms)</option>
                  <option value="header_exists">Header Exists</option>
                </select>

                <input
                  type="text"
                  value={a.target}
                  onChange={(e) => handleUpdateAssertion(idx, 'target', e.target.value)}
                  placeholder="Target (e.g. status, token, total)"
                  className="bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono text-slate-800 flex-1"
                />

                <input
                  type="text"
                  value={typeof a.expected_value === 'object' ? JSON.stringify(a.expected_value) : String(a.expected_value ?? '')}
                  onChange={(e) => {
                    let v: any = e.target.value;
                    if (v === 'true') v = true;
                    else if (v === 'false') v = false;
                    else if (!isNaN(Number(v)) && v.trim() !== '') v = Number(v);
                    handleUpdateAssertion(idx, 'expected_value', v);
                  }}
                  placeholder="Expected Value"
                  className="bg-white border border-slate-300 rounded px-2 py-1 text-xs font-mono text-slate-800 w-32"
                />

                <button
                  type="button"
                  onClick={() => handleRemoveAssertion(idx)}
                  className="text-slate-400 hover:text-rose-600 p-1 transition-colors"
                  title="Remove assertion"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-slate-200 flex items-center justify-end space-x-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 bg-white border border-slate-300 text-slate-700 rounded-md text-xs font-medium hover:bg-slate-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 bg-slate-900 text-white rounded-md text-xs font-medium hover:bg-slate-800 transition-colors shadow-2xs"
          >
            {isEditing ? 'Save Changes' : 'Create Test Case'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
