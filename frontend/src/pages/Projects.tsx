import React from 'react';
import { Project } from '../types';
import { Plus, Trash2, FileCode2, Edit3, Globe, Check } from 'lucide-react';

interface ProjectsProps {
  projects: Project[];
  activeProject: Project | null;
  onSelectProject: (p: Project) => void;
  onDeleteProject: (id: string) => void;
  onOpenCreateModal: () => void;
  onOpenEditModal: (project: Project) => void;
  onOpenSpecModal: () => void;
}

export const Projects: React.FC<ProjectsProps> = ({
  projects,
  activeProject,
  onSelectProject,
  onDeleteProject,
  onOpenCreateModal,
  onOpenEditModal,
  onOpenSpecModal,
}) => {
  return (
    <div className="space-y-6 font-sans">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">Workspaces & API Projects</h1>
          <p className="text-xs text-slate-500 mt-0.5">Manage target API environments, base URLs, and OpenAPI specifications.</p>
        </div>
        <button
          onClick={onOpenCreateModal}
          className="flex items-center space-x-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium px-3.5 py-1.5 rounded-md transition-colors shadow-2xs"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Workspace</span>
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-slate-500 text-xs shadow-2xs space-y-2">
          <div>No projects available.</div>
          <button
            onClick={onOpenCreateModal}
            className="text-indigo-600 font-medium hover:underline text-xs"
          >
            + Click here to create an API workspace
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((p) => {
            const isSelected = activeProject?.id === p.id;
            return (
              <div
                key={p.id}
                className={`bg-white border p-5 rounded-xl flex flex-col justify-between space-y-4 transition-all shadow-2xs ${
                  isSelected ? 'border-indigo-600 ring-2 ring-indigo-500/20' : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-sm font-bold text-slate-900 tracking-tight">{p.name}</h3>
                    {isSelected ? (
                      <span className="text-[10px] font-sans font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-0.5 rounded-full flex items-center space-x-1">
                        <Check className="w-3 h-3 text-indigo-600" />
                        <span>Active Workspace</span>
                      </span>
                    ) : (
                      <button
                        onClick={() => onSelectProject(p)}
                        className="text-[11px] text-slate-500 hover:text-slate-900 font-medium hover:underline"
                      >
                        Set as Active
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">{p.description || 'Target API workspace environment.'}</p>
                  
                  <div className="flex items-center space-x-2 text-[11px] text-slate-500 mt-3 font-mono bg-slate-50 px-2.5 py-1.5 rounded-md border border-slate-200">
                    <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{p.base_url || 'https://api.example.com'}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => onSelectProject(p)}
                      className={`text-xs px-3 py-1.5 rounded-md font-medium transition-colors border shadow-2xs ${
                        isSelected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
                      }`}
                    >
                      {isSelected ? 'Current Active' : 'Switch to this'}
                    </button>
                    <button
                      onClick={() => onOpenEditModal(p)}
                      className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs px-2.5 py-1.5 rounded-md font-medium transition-colors flex items-center space-x-1 shadow-2xs"
                      title="Edit Workspace"
                    >
                      <Edit3 className="w-3 h-3 text-slate-500" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => {
                        onSelectProject(p);
                        onOpenSpecModal();
                      }}
                      className="bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs px-2.5 py-1.5 rounded-md font-medium transition-colors flex items-center space-x-1 shadow-2xs"
                    >
                      <FileCode2 className="w-3 h-3 text-slate-500" />
                      <span>Spec</span>
                    </button>
                  </div>

                  <button
                    onClick={() => onDeleteProject(p.id)}
                    className="text-slate-400 hover:text-rose-600 transition-colors p-1.5 rounded hover:bg-slate-100"
                    title="Delete Project"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
