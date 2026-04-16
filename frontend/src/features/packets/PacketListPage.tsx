import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { packetsApi } from '@/api/packets';
import { tagsApi } from '@/api/tags';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Packet, Tag } from '@/types';
import { useAuth } from '@/hooks/useAuth';
import { hasPermission } from '@/lib/permissions';
import { canDeletePacket } from '@/hooks/usePermission';
import { cn } from '@/lib/utils';
import {
  FileSearch, Download, Trash2, Tag as TagIcon, X, Search,
  SortAsc, SortDesc, ArrowUpDown, Check, Filter,
  Clock, User, FileText, Database, Plus, AlertTriangle
} from 'lucide-react';

type SortField = 'created_at' | 'filename' | 'file_size';
type SortOrder = 'asc' | 'desc';

export function PacketListPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedPackets, setSelectedPackets] = useState<string[]>([]);
  const [sortField, setSortField] = useState<SortField>('created_at');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [selectedPacket, setSelectedPacket] = useState<Packet | null>(null);
  const [showTagModal, setShowTagModal] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [packetToDelete, setPacketToDelete] = useState<Packet | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const canTag = user && hasPermission(user.role, 'tag_packet');
  const canDelete = user && hasPermission(user.role, 'delete_packet');
  const canDownload = user && hasPermission(user.role, 'download_packet');

  const { data, isLoading } = useQuery({
    queryKey: ['packets', page, selectedTags],
    queryFn: () => packetsApi.list({ page, page_size: 20, tags: selectedTags.join(',') }),
  });

  const { data: allTags } = useQuery({
    queryKey: ['tags'],
    queryFn: () => tagsApi.list(),
  });

  const addTagMutation = useMutation({
    mutationFn: ({ packetId, tagId }: { packetId: string; tagId: string }) =>
      packetsApi.addTag(packetId, tagId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packets'] });
    },
  });

  const removeTagMutation = useMutation({
    mutationFn: ({ packetId, tagId }: { packetId: string; tagId: string }) =>
      packetsApi.removeTag(packetId, tagId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packets'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => packetsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packets'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
      setSelectedPackets([]);
      setShowDeleteConfirm(false);
      setPacketToDelete(null);
      setDeleteError(null);
    },
    onError: (error: any) => {
      setDeleteError(error.response?.data?.detail || '删除失败');
    },
  });

  const handleDeleteClick = (packet: Packet) => {
    setPacketToDelete(packet);
    setDeleteError(null);
    setShowDeleteConfirm(true);
  };

  const confirmDelete = () => {
    if (packetToDelete) {
      deleteMutation.mutate(packetToDelete.id);
    }
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortOrder('desc');
    }
  };

  const sortedPackets = useMemo(() => {
    if (!data?.items) return [];
    return [...data.items].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'filename':
          comparison = a.filename.localeCompare(b.filename);
          break;
        case 'file_size':
          comparison = a.file_size - b.file_size;
          break;
        case 'created_at':
        default:
          comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [data?.items, sortField, sortOrder]);

  const filteredPackets = useMemo(() => {
    if (!search.trim()) return sortedPackets;
    const searchLower = search.toLowerCase();
    return sortedPackets.filter(p =>
      p.filename.toLowerCase().includes(searchLower) ||
      p.uploaded_by_username?.toLowerCase().includes(searchLower) ||
      p.tags.some(t => t.toLowerCase().includes(searchLower))
    );
  }, [sortedPackets, search]);

  const toggleSelectAll = () => {
    if (selectedPackets.length === filteredPackets.length) {
      setSelectedPackets([]);
    } else {
      setSelectedPackets(filteredPackets.map(p => p.id));
    }
  };

  const toggleSelectPacket = (id: string) => {
    setSelectedPackets(prev =>
      prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]
    );
  };

  const handleBatchDownload = async () => {
    // For batch download, we would need a zip endpoint
    // For now, download each selected packet
    for (const packetId of selectedPackets) {
      const packet = filteredPackets.find(p => p.id === packetId);
      if (packet) {
        await packetsApi.download(packetId, packet.filename);
      }
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const SortButton = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
    <button
      onClick={() => handleSort(field)}
      className={cn(
        "inline-flex items-center gap-1 text-xs font-medium transition-colors",
        sortField === field ? "text-cyan-600" : "text-slate-500 hover:text-slate-700"
      )}
    >
      {children}
      {sortField === field ? (
        sortOrder === 'asc' ? <SortAsc className="w-3 h-3" /> : <SortDesc className="w-3 h-3" />
      ) : (
        <ArrowUpDown className="w-3 h-3 opacity-50" />
      )}
    </button>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">数据列表</h1>
          <p className="text-sm text-slate-500 mt-1">管理网络数据包文件</p>
        </div>
        <div className="flex items-center gap-3">
          {selectedPackets.length > 0 && (
            <div className="flex items-center gap-2 mr-4">
              <span className="text-sm text-slate-500">已选择 {selectedPackets.length} 项</span>
              {canDownload && (
                <Button size="sm" variant="outline" onClick={handleBatchDownload}>
                  <Download className="w-4 h-4 mr-1" />
                  批量下载
                </Button>
              )}
              {canDelete && (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => {
                    const toDelete = filteredPackets
                      .filter(p => selectedPackets.includes(p.id))
                      .filter(p => user && canDeletePacket(p.uploaded_by, p.uploaded_by_role, user.id, user.role))
                      .map(p => p.id);
                    toDelete.forEach(id => deleteMutation.mutate(id));
                  }}
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  删除
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Search and Filter Bar */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4">
        <div className="flex flex-wrap gap-4 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <Input
              placeholder="搜索文件名、上传者、标签..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-10"
            />
          </div>

          <div className="relative">
            <Button
              variant={showFilter ? "default" : "outline"}
              size="sm"
              onClick={() => setShowFilter(!showFilter)}
              className={showFilter ? "bg-cyan-600" : ""}
            >
              <Filter className="w-4 h-4 mr-1" />
              筛选
              {selectedTags.length > 0 && (
                <span className="ml-1 px-1.5 py-0.5 rounded-full bg-white/20 text-xs">
                  {selectedTags.length}
                </span>
              )}
            </Button>

            {showFilter && (
              <div className="absolute top-full right-0 mt-2 w-64 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-lg p-3 z-10">
                <div className="text-xs font-medium text-slate-500 mb-2">按标签筛选</div>
                <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
                  {allTags?.map((tag: Tag) => (
                    <button
                      key={tag.id}
                      onClick={() => {
                        setSelectedTags(prev =>
                          prev.includes(tag.id)
                            ? prev.filter(id => id !== tag.id)
                            : [...prev, tag.id]
                        );
                      }}
                      className={cn(
                        "inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs transition-colors",
                        selectedTags.includes(tag.id)
                          ? "bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300 hover:bg-slate-200"
                      )}
                    >
                      {selectedTags.includes(tag.id) && <Check className="w-3 h-3" />}
                      <TagIcon className="w-3 h-3" />
                      {tag.name}
                    </button>
                  ))}
                </div>
                {selectedTags.length > 0 && (
                  <button
                    onClick={() => setSelectedTags([])}
                    className="mt-2 text-xs text-slate-500 hover:text-slate-700"
                  >
                    清除筛选
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Packets Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={selectedPackets.length === filteredPackets.length && filteredPackets.length > 0}
                    onChange={toggleSelectAll}
                    className="rounded border-slate-300"
                  />
                </th>
                <th className="text-left px-4 py-3">
                  <SortButton field="filename">
                    <FileText className="w-3 h-3" />
                    文件名
                  </SortButton>
                </th>
                <th className="text-left px-4 py-3">
                  <SortButton field="file_size">
                    <Database className="w-3 h-3" />
                    大小
                  </SortButton>
                </th>
                <th className="text-left px-4 py-3">
                  <User className="w-3 h-3 inline mr-1" />
                  上传者
                </th>
                <th className="text-left px-4 py-3">
                  <TagIcon className="w-3 h-3 inline mr-1" />
                  标签
                </th>
                <th className="text-left px-4 py-3">
                  <SortButton field="created_at">
                    <Clock className="w-3 h-3" />
                    时间
                  </SortButton>
                </th>
                <th className="text-right px-4 py-3">操作</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">加载中...</td>
                </tr>
              ) : filteredPackets.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    <FileSearch className="w-12 h-12 mx-auto mb-3 opacity-30" />
                    <p>{search ? '未找到匹配的数据包' : '暂无数据包'}</p>
                  </td>
                </tr>
              ) : (
                filteredPackets.map((packet: Packet) => (
                  <tr
                    key={packet.id}
                    className={cn(
                      "hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer",
                      selectedPackets.includes(packet.id) && "bg-cyan-50 dark:bg-cyan-900/10"
                    )}
                    onClick={() => setSelectedPacket(packet)}
                  >
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selectedPackets.includes(packet.id)}
                        onChange={() => toggleSelectPacket(packet.id)}
                        className="rounded border-slate-300"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-cyan-500" />
                        <span className="font-medium text-slate-900 dark:text-white">{packet.filename}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500">
                      {formatSize(packet.file_size)}
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500">
                      {packet.uploaded_by_username || '-'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {packet.tags.slice(0, 3).map((tag, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-xs text-slate-600 dark:text-slate-300"
                          >
                            <TagIcon className="w-2.5 h-2.5" />
                            {tag}
                          </span>
                        ))}
                        {packet.tags.length > 3 && (
                          <span className="text-xs text-slate-400">+{packet.tags.length - 3}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-500">
                      {formatDate(packet.created_at)}
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        {canDownload && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => packetsApi.download(packet.id, packet.filename)}
                          >
                            <Download className="w-4 h-4" />
                          </Button>
                        )}
                        {canTag && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setSelectedPacket(packet);
                              setShowTagModal(true);
                            }}
                          >
                            <TagIcon className="w-4 h-4" />
                          </Button>
                        )}
                        {canDelete && user && canDeletePacket(packet.uploaded_by, packet.uploaded_by_role, user.id, user.role) && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteClick(packet)}
                            className="text-red-600 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && data.total > 20 && (
          <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <div className="text-sm text-slate-500">
              共 {data.total} 个数据包
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                上一页
              </Button>
              <span className="text-sm px-2">第 {page} 页</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(p => p + 1)}
                disabled={page * 20 >= data.total}
              >
                下一页
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Packet Detail Modal */}
      {selectedPacket && !showTagModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSelectedPacket(null)} />
          <div className="relative bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-lg max-h-[80vh] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
              <h3 className="font-semibold text-slate-900 dark:text-white">数据包详情</h3>
              <button onClick={() => setSelectedPacket(null)} className="p-1 rounded hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="p-5 space-y-4 overflow-y-auto max-h-[60vh]">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-slate-500">文件名</label>
                  <div className="font-medium text-slate-900 dark:text-white mt-1">{selectedPacket.filename}</div>
                </div>
                <div>
                  <label className="text-xs text-slate-500">大小</label>
                  <div className="font-medium text-slate-900 dark:text-white mt-1">{formatSize(selectedPacket.file_size)}</div>
                </div>
                <div>
                  <label className="text-xs text-slate-500">上传者</label>
                  <div className="font-medium text-slate-900 dark:text-white mt-1">{selectedPacket.uploaded_by_username || '-'}</div>
                </div>
                <div>
                  <label className="text-xs text-slate-500">上传时间</label>
                  <div className="font-medium text-slate-900 dark:text-white mt-1">{formatDate(selectedPacket.created_at)}</div>
                </div>
                <div className="col-span-2">
                  <label className="text-xs text-slate-500">Checksum</label>
                  <div className="font-mono text-xs text-slate-600 dark:text-slate-400 mt-1 break-all">{selectedPacket.checksum || '-'}</div>
                </div>
                {selectedPacket.description && (
                  <div className="col-span-2">
                    <label className="text-xs text-slate-500">描述</label>
                    <div className="text-sm text-slate-700 dark:text-slate-300 mt-1">{selectedPacket.description}</div>
                  </div>
                )}
                <div className="col-span-2">
                  <label className="text-xs text-slate-500">标签</label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {selectedPacket.tags.map((tag, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-700 text-sm"
                      >
                        <TagIcon className="w-3 h-3" />
                        {tag}
                      </span>
                    ))}
                    {selectedPacket.tags.length === 0 && (
                      <span className="text-sm text-slate-400">无标签</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
            <div className="px-5 py-4 border-t border-slate-200 dark:border-slate-700 flex justify-end gap-2">
              {canDownload && (
                <Button
                  onClick={() => packetsApi.download(selectedPacket.id, selectedPacket.filename)}
                >
                  <Download className="w-4 h-4 mr-2" />
                  下载
                </Button>
              )}
              {canTag && (
                <Button variant="outline" onClick={() => setShowTagModal(true)}>
                  <TagIcon className="w-4 h-4 mr-2" />
                  管理标签
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tag Management Modal */}
      {selectedPacket && showTagModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => { setShowTagModal(false); setSelectedPacket(null); }} />
          <div className="relative bg-white dark:bg-slate-900 rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
              <h3 className="font-semibold text-slate-900 dark:text-white">管理标签</h3>
              <button onClick={() => { setShowTagModal(false); setSelectedPacket(null); }} className="p-1 rounded hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>
            <div className="p-5">
              <div className="text-sm text-slate-500 mb-3">数据包: {selectedPacket.filename}</div>
              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-500">当前标签</div>
                <div className="flex flex-wrap gap-2 mb-4">
                  {selectedPacket.tags.map((tag, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-cyan-100 dark:bg-cyan-900/30 text-cyan-700 dark:text-cyan-400 text-sm"
                    >
                      {tag}
                      <button
                        onClick={() => {
                          const tagId = allTags?.find((t: Tag) => t.name === tag)?.id;
                          if (tagId) removeTagMutation.mutate({ packetId: selectedPacket.id, tagId });
                        }}
                        className="ml-1 hover:text-red-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  {selectedPacket.tags.length === 0 && (
                    <span className="text-sm text-slate-400">无标签</span>
                  )}
                </div>

                <div className="text-xs font-medium text-slate-500">添加标签</div>
                <div className="flex flex-wrap gap-2">
                  {allTags?.filter((t: Tag) => !selectedPacket.tags.includes(t.name)).map((tag: Tag) => (
                    <button
                      key={tag.id}
                      onClick={() => addTagMutation.mutate({ packetId: selectedPacket.id, tagId: tag.id })}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-sm hover:bg-slate-200"
                    >
                      <Plus className="w-3 h-3" />
                      {tag.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent className="!p-0 overflow-hidden">
          <div className="p-6">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  确认删除数据包
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  确定要删除数据包 "<span className="font-medium text-slate-700 dark:text-slate-300">{packetToDelete?.filename}</span>" 吗？此操作无法撤销。
                </p>
                {deleteError && (
                  <div className="mt-3 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                    <p className="text-sm text-red-600 dark:text-red-400">{deleteError}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
          <DialogFooter className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700">
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteConfirm(false);
                setPacketToDelete(null);
                setDeleteError(null);
              }}
            >
              取消
            </Button>
            <Button
              onClick={confirmDelete}
              disabled={deleteMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleteMutation.isPending ? '删除中...' : '确认删除'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
