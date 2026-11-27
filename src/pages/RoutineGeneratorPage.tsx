import { useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Edit3,
  GitCompare,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useToast } from '../components/Toast';
import type { DailyRoutine, EnvironmentData, RoutineItem, UserProfile } from '../types';

interface RoutineGeneratorPageProps {
  profile: UserProfile;
  env: EnvironmentData | null;
  todayRoutine: DailyRoutine;
  yesterdayRoutine: DailyRoutine | null;
  onUpdateTodayRoutine: (routine: DailyRoutine) => Promise<void>;
}

export function RoutineGeneratorPage({
  profile,
  env,
  todayRoutine,
  yesterdayRoutine,
  onUpdateTodayRoutine,
}: RoutineGeneratorPageProps) {
  const { showToast } = useToast();
  const [workStart, setWorkStart] = useState('08:30');
  const [workEnd, setWorkEnd] = useState('17:30');
  const [outdoorGoal, setOutdoorGoal] = useState('School drop-off & evening walk');
  const [generating, setGenerating] = useState(false);
  const [compareMode, setCompareMode] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editActionText, setEditActionText] = useState('');

  const [newTaskTime, setNewTaskTime] = useState('07:15 PM');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskAction, setNewTaskAction] = useState('');

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await fetch('/api/ai/routine', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          env: env || { unavailable: true },
          workStart,
          workEnd,
          outdoorGoal,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate routine');

      const updated: DailyRoutine = {
        dateKey: new Date().toISOString().slice(0, 10),
        city: profile.city,
        aqiAtGeneration: env?.aqi ?? 0,
        items: data.items,
      };
      await onUpdateTodayRoutine(updated);
      showToast('Personalized daily routine generated for current AQI.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Routine generation failed', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const toggleComplete = async (id: string) => {
    const items = todayRoutine.items.map((it) =>
      it.id === id ? { ...it, completed: !it.completed } : it
    );
    await onUpdateTodayRoutine({ ...todayRoutine, items });
  };

  const startEdit = (item: RoutineItem) => {
    setEditingId(item.id);
    setEditTitle(item.title);
    setEditTime(item.time);
    setEditActionText(item.actions.join('; '));
  };

  const saveEdit = async (id: string) => {
    const items = todayRoutine.items.map((it) =>
      it.id === id
        ? {
            ...it,
            title: editTitle.trim() || it.title,
            time: editTime.trim() || it.time,
            actions: editActionText
              .split(';')
              .map((s) => s.trim())
              .filter(Boolean),
          }
        : it
    );
    setEditingId(null);
    await onUpdateTodayRoutine({ ...todayRoutine, items });
    showToast('Activity updated.', 'success');
  };

  const removeTask = async (id: string) => {
    const items = todayRoutine.items.filter((it) => it.id !== id);
    await onUpdateTodayRoutine({ ...todayRoutine, items });
    showToast('Task removed from today’s routine.', 'info');
  };

  const addPersonalTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const item: RoutineItem = {
      id: `personal-${Date.now()}`,
      time: newTaskTime.trim() || '07:00 PM',
      title: newTaskTitle.trim(),
      category: 'Personal',
      actions: newTaskAction.trim() ? [newTaskAction.trim()] : ['Complete mindfully with low-emission awareness'],
      aiReason: 'Personal task added to align with your household’s daily exposure and energy plan.',
      exposureRisk: env?.aqi && env.aqi > 200 ? 'Moderate' : 'Low',
      ecoBenefit: 'Supports intentional low-waste daily scheduling.',
      completed: false,
    };
    await onUpdateTodayRoutine({
      ...todayRoutine,
      items: [...todayRoutine.items, item],
    });
    setNewTaskTitle('');
    setNewTaskAction('');
    showToast('Personal task added to today’s routine.', 'success');
  };

  const completedCount = todayRoutine.items.filter((i) => i.completed).length;

  return (
    <div className="space-y-6 pb-8">
      {/* Header & Generator Controls */}
      <section className="surface-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#164E3B]">
              Sustainability Planner · Family Wellness Advisor
            </div>
            <h1 className="text-2xl font-bold text-[#202B27] mt-1">Smart Daily Routine Generator</h1>
            <p className="text-sm text-[#5A6B64] mt-1">
              Adapts commute, ventilation, and family outdoor timing to {profile.city}’s{' '}
              {env && !env.unavailable ? `AQI ${env.aqi} (${env.category})` : 'current conditions'}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCompareMode(!compareMode)}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                compareMode
                  ? 'bg-[#164E3B] text-white border-[#164E3B]'
                  : 'border-[#164E3B]/20 text-[#202B27] hover:bg-[#F5F8F6]'
              }`}
            >
              <GitCompare className="w-4 h-4" />
              {compareMode ? 'Hide Comparison' : 'Compare Yesterday vs Today'}
            </button>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#164E3B] text-white text-xs font-semibold hover:bg-[#123F30] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              {generating ? 'Generating AI Schedule...' : 'Generate New AI Routine'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-4 border-t border-[#164E3B]/10">
          <div>
            <label className="block text-xs font-medium text-[#5A6B64] mb-1">Work / School Start</label>
            <input
              type="time"
              value={workStart}
              onChange={(e) => setWorkStart(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm font-mono-data"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#5A6B64] mb-1">Work / School End</label>
            <input
              type="time"
              value={workEnd}
              onChange={(e) => setWorkEnd(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm font-mono-data"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#5A6B64] mb-1">Outdoor Activity Need</label>
            <input
              type="text"
              value={outdoorGoal}
              onChange={(e) => setOutdoorGoal(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Yesterday vs Today Comparison */}
      {compareMode && (
        <section className="surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#164E3B]" />
            <h2 className="text-lg font-bold text-[#202B27]">Yesterday vs Today Routine Comparison</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-4 rounded-xl bg-[#F5F8F6] space-y-3">
              <div className="flex items-center justify-between text-xs text-[#5A6B64]">
                <span className="font-semibold text-[#202B27]">
                  Yesterday ({yesterdayRoutine?.dateKey || 'Baseline'})
                </span>
                <span className="font-mono-data">
                  {yesterdayRoutine
                    ? `${yesterdayRoutine.items.filter((i) => i.completed).length}/${yesterdayRoutine.items.length} completed · AQI ${yesterdayRoutine.aqiAtGeneration}`
                    : 'No saved yesterday schedule'}
                </span>
              </div>
              {yesterdayRoutine ? (
                <ul className="space-y-2 text-xs text-[#202B27]">
                  {yesterdayRoutine.items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-2 py-1 border-b border-[#164E3B]/10 last:border-0">
                      <span>
                        <strong className="font-mono-data">{item.time}</strong> · {item.title}
                      </span>
                      <span className={item.completed ? 'text-[#164E3B] font-semibold' : 'text-[#5A6B64]'}>
                        {item.completed ? 'Done' : 'Skipped'}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[#5A6B64]">
                  As you save routines across consecutive days, yesterday’s completed schedule will appear here for side-by-side comparison.
                </p>
              )}
            </div>

            <div className="p-4 rounded-xl bg-[#B9E4CD]/20 border border-[#164E3B]/15 space-y-3">
              <div className="flex items-center justify-between text-xs text-[#5A6B64]">
                <span className="font-semibold text-[#164E3B]">Today ({todayRoutine.dateKey})</span>
                <span className="font-mono-data text-[#164E3B] font-semibold">
                  {completedCount}/{todayRoutine.items.length} completed · AQI {todayRoutine.aqiAtGeneration || env?.aqi || '—'}
                </span>
              </div>
              <ul className="space-y-2 text-xs text-[#202B27]">
                {todayRoutine.items.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-2 py-1 border-b border-[#164E3B]/10 last:border-0">
                    <span>
                      <strong className="font-mono-data">{item.time}</strong> · {item.title}
                    </span>
                    <span className={item.completed ? 'text-[#164E3B] font-semibold' : 'text-[#5A6B64]'}>
                      {item.completed ? 'Done' : 'Pending'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Main Routine Timeline + Add Task */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-base font-bold text-[#202B27]">
              Today’s Schedule · <span className="font-mono-data text-[#164E3B]">{completedCount}/{todayRoutine.items.length}</span> completed
            </h2>
          </div>

          {todayRoutine.items.map((item) => (
            <div
              key={item.id}
              className={`surface-card rounded-2xl p-5 transition-opacity ${
                item.completed ? 'opacity-75 bg-[#F5F8F6]' : 'bg-white'
              }`}
            >
              {editingId === item.id ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={editTime}
                      onChange={(e) => setEditTime(e.target.value)}
                      className="px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm font-mono-data"
                    />
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm"
                    />
                  </div>
                  <input
                    type="text"
                    value={editActionText}
                    onChange={(e) => setEditActionText(e.target.value)}
                    placeholder="Separate actions with semicolons (;)"
                    className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="px-3 py-1.5 rounded-lg text-xs text-[#5A6B64] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => saveEdit(item.id)}
                      className="px-4 py-1.5 rounded-lg bg-[#164E3B] text-white text-xs font-semibold cursor-pointer"
                    >
                      Save Changes
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-4">
                  <button
                    type="button"
                    onClick={() => toggleComplete(item.id)}
                    aria-label={`Mark ${item.title} completed`}
                    className={`mt-1 w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      item.completed
                        ? 'bg-[#164E3B] border-[#164E3B] text-white'
                        : 'border-[#164E3B]/35 hover:border-[#164E3B]'
                    }`}
                  >
                    {item.completed && <Check className="w-4 h-4" />}
                  </button>

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 text-xs text-[#5A6B64]">
                        <span className="inline-flex items-center gap-1 font-mono-data font-semibold text-[#164E3B]">
                          <Clock className="w-3.5 h-3.5" />
                          {item.time}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <span>Exposure: {item.exposureRisk}</span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          title="Edit activity"
                          className="p-1.5 rounded-lg text-[#5A6B64] hover:text-[#164E3B] hover:bg-[#F5F8F6] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeTask(item.id)}
                          title="Remove activity"
                          className="p-1.5 rounded-lg text-[#5A6B64] hover:text-[#E76F51] hover:bg-[#F5F8F6] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <h3 className={`text-base font-bold text-[#202B27] ${item.completed ? 'line-through' : ''}`}>
                      {item.title}
                    </h3>

                    <ul className="space-y-1 text-sm text-[#202B27]">
                      {item.actions.map((act, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-[#164E3B] font-bold">•</span>
                          <span>{act}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="pt-2 border-t border-[#164E3B]/10 text-xs text-[#5A6B64] space-y-1">
                      <div>
                        <strong className="text-[#164E3B]">Why recommended: </strong>
                        {item.aiReason}
                      </div>
                      <div>
                        <strong className="text-[#202B27]">Eco benefit: </strong>
                        {item.ecoBenefit}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Add Personal Task */}
        <aside className="lg:col-span-4 space-y-4">
          <form onSubmit={addPersonalTask} className="surface-card rounded-2xl p-5 space-y-4">
            <h2 className="text-base font-bold text-[#202B27]">Add Personal Task</h2>
            <div>
              <label className="block text-xs font-medium text-[#5A6B64] mb-1">Time</label>
              <input
                type="text"
                value={newTaskTime}
                onChange={(e) => setNewTaskTime(e.target.value)}
                placeholder="e.g., 07:15 PM"
                className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm font-mono-data"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5A6B64] mb-1">Task Title *</label>
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="e.g., Grocery walk or run dishwasher eco mode"
                className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#5A6B64] mb-1">Action Detail</label>
              <input
                type="text"
                value={newTaskAction}
                onChange={(e) => setNewTaskAction(e.target.value)}
                placeholder="e.g., Carry cloth bags & walk inner lane"
                className="w-full px-3 py-2 rounded-xl border border-[#164E3B]/20 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#164E3B] text-white text-sm font-semibold hover:bg-[#123F30] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add to Today’s Routine
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
