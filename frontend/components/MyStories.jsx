import React, { useState, useEffect } from 'react';
import { BookOpen, Trash2, ArrowRight, Loader2, RefreshCw } from 'lucide-react';

export default function MyStories({ onSelectStory }) {
  const [stories, setStories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(null);

  const fetchStories = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/story/my-stories');
      if (res.ok) {
        const data = await res.json();
        setStories(data);
      }
    } catch (err) {
      console.error('Failed to load stories:', err);
    }
    setLoading(false);
  };

  useEffect(() => { fetchStories(); }, []);

  const handleDelete = async (storyId) => {
    if (!confirm('Are you sure you want to delete this story and all its generated artwork?')) return;
    setDeleting(storyId);
    try {
      await fetch(`/api/story/my-stories/${storyId}`, { method: 'DELETE' });
      setStories(prev => prev.filter(s => s.story_id !== storyId));
    } catch (err) {
      console.error('Delete failed:', err);
    }
    setDeleting(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-5 h-5 text-amber-400 animate-spin" />
        <span className="ml-2 text-xs text-amber-300">Loading your stories...</span>
      </div>
    );
  }

  if (stories.length === 0) {
    return (
      <div className="text-center py-8 text-amber-300/60 text-xs">
        <BookOpen className="w-8 h-8 mx-auto mb-2 opacity-40" />
        <p>No stories created yet. Upload your first story above!</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-serif font-bold text-amber-200 flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-amber-400" />
          My Created Stories ({stories.length})
        </h3>
        <button
          type="button"
          onClick={fetchStories}
          className="p-1.5 rounded-lg bg-black/30 border border-amber-900/40 text-amber-400 hover:text-amber-200 transition-colors"
          title="Refresh"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {stories.map((story) => (
          <div
            key={story.story_id}
            className="p-4 rounded-xl bg-gradient-to-br from-[#20120c] to-[#140b07] border border-amber-900/50 hover:border-amber-600/60 transition-colors group"
          >
            <div className="flex items-start justify-between mb-2">
              <div>
                <h4 className="text-sm font-serif font-bold text-amber-100 group-hover:text-amber-300">
                  {story.title}
                </h4>
                <p className="text-[11px] text-amber-400/70 mt-0.5">
                  {story.source_tradition} • {story.panel_count} panels
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(story.story_id)}
                disabled={deleting === story.story_id}
                className="p-1.5 rounded-lg text-amber-500/50 hover:text-red-400 hover:bg-red-950/40 transition-colors"
                title="Delete story"
              >
                {deleting === story.story_id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            <p className="text-[10px] text-amber-300/50 uppercase tracking-wider mb-3">
              {story.indian_style} × {story.japanese_style}
            </p>

            <button
              type="button"
              onClick={() => onSelectStory(story)}
              className="w-full py-2 rounded-lg bg-amber-800/50 hover:bg-amber-700 text-amber-200 hover:text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <span>Open in Butai Stage</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}