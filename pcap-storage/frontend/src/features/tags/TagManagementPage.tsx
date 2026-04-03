import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { tagsApi } from '@/api/tags';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tag } from '@/types';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { hasPermission } from '@/lib/permissions';
import { canDeleteTag } from '@/hooks/usePermission';
import {
  Tag as TagIcon, Search, SortAsc, SortDesc,
  Clock, User, X, Trash2
} from 'lucide-react';

type SortOrder = 'asc' | 'desc';

export function TagManagementPage() {
  const [searchName, setSearchName] = useState('');
  const [searchUsername, setSearchUsername] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const canDelete = user && hasPermission(user.role, 'delete_tag');

  const { data: tags, isLoading } = useQuery({
    queryKey: ['tags', searchName, searchUsername],
    queryFn: () => tagsApi.list({
      search: searchName || undefined,
      username: searchUsername || undefined
    }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => tagsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
    },
  });

  const handleSort = () => {
    setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
  };

  const sortedTags = [...(tags || [])].sort((a, b) => {
    const comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    return sortOrder === 'asc' ? comparison : -comparison;
  });

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">标签</h1>
          <p className="text-sm text-slate-500 mt-1">浏览所有标签及其创建者</p>
        </div>
      </div>

      {/* Search Filters */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-5">
        <div className="flex flex-wrap gap-4 items-end">
          <div className="flex-1 min-w-[200px] space-y-2">
            <label className="text-xs text-slate-500 font-medium">搜索标签名</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="输入标签名称"
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
                className="pl-9 h-10"
              />
            </div>
          </div>
          <div className="flex-1 min-w-[200px] space-y-2">
            <label className="text-xs text-slate-500 font-medium">搜索创建者</label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="输入用户名"
                value={searchUsername}
                onChange={(e) => setSearchUsername(e.target.value)}
                className="pl-9 h-10"
              />
            </div>
          </div>
          {(searchName || searchUsername) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setSearchName(''); setSearchUsername(''); }}
              className="h-10"
            >
              <X className="w-4 h-4 mr-1" />
              清除
            </Button>
          )}
        </div>
      </div>

      {/* Tags List */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900 dark:text-white">
            标签列表
            <span className="ml-2 text-sm font-normal text-slate-400">({tags?.length || 0})</span>
          </h2>
          <button
            onClick={handleSort}
            className={cn(
              "inline-flex items-center gap-1 text-sm font-medium transition-colors",
              "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
            )}
          >
            <Clock className="w-4 h-4" />
            创建时间
            {sortOrder === 'asc' ? <SortAsc className="w-4 h-4" /> : <SortDesc className="w-4 h-4" />}
          </button>
        </div>

        {/* Table Header */}
        <div className="grid grid-cols-12 gap-4 px-5 py-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-500 uppercase tracking-wider">
          <div className="col-span-4">标签名称</div>
          <div className="col-span-4">创建者</div>
          <div className="col-span-3">创建时间</div>
          <div className="col-span-1"></div>
        </div>

        {/* Table Body */}
        <div className="divide-y divide-slate-200 dark:divide-slate-700">
          {isLoading ? (
            <div className="text-center py-12 text-slate-400">加载中...</div>
          ) : sortedTags.length === 0 ? (
            <div className="text-center py-12">
              <TagIcon className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p className="text-slate-400">
                {searchName || searchUsername ? '未找到匹配的标签' : '暂无标签数据'}
              </p>
            </div>
          ) : (
            sortedTags.map((tag: Tag) => (
              <div
                key={tag.id}
                className="grid grid-cols-12 gap-4 px-5 py-4 items-center hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
              >
                <div className="col-span-4">
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-cyan-50 to-blue-50 dark:from-cyan-900/20 dark:to-blue-900/20 border border-cyan-100 dark:border-cyan-800">
                    <TagIcon className="w-3 h-3 text-cyan-500" />
                    <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{tag.name}</span>
                  </div>
                </div>
                <div className="col-span-4">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center text-white text-xs font-medium">
                      {tag.created_by_username?.charAt(0).toUpperCase() || '?'}
                    </div>
                    <span className="text-sm text-slate-600 dark:text-slate-400">
                      {tag.created_by_username || '-'}
                    </span>
                  </div>
                </div>
                <div className="col-span-3 text-sm text-slate-500">
                  {formatDate(tag.created_at)}
                </div>
                <div className="col-span-1 flex justify-end">
                  {canDelete && user && canDeleteTag(tag.created_by, tag.created_by_role, user.id, user.role) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteMutation.mutate(tag.id)}
                      disabled={deleteMutation.isPending}
                      className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
