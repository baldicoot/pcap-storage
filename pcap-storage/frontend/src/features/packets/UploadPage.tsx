import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { packetsApi } from '@/api/packets';
import { tagsApi } from '@/api/tags';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { useAuth } from '@/hooks/useAuth';
import { hasPermission } from '@/lib/permissions';
import { canDeletePacket, canDeleteTag } from '@/hooks/usePermission';
import { cn } from '@/lib/utils';
import { UserRole } from '@/types';
import {
  Upload, FileSearch, Trash2, Tag as TagIcon, Plus,
  CloudUpload, FileText, Check, AlertCircle, Loader2, AlertTriangle,
  ChevronDown, X
} from 'lucide-react';

function getAvailableRoles(userRole: UserRole): UserRole[] {
  const roleHierarchy: Record<UserRole, UserRole[]> = {
    admin: ['power_user', 'user', 'readonly'],
    power_user: ['user', 'readonly'],
    user: ['readonly'],
    readonly: [],
  };
  return roleHierarchy[userRole] || [];
}

export function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const [hiddenFromRoles, setHiddenFromRoles] = useState<UserRole[]>([]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [packetToDelete, setPacketToDelete] = useState<{ id: string; filename: string } | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showDeleteTagConfirm, setShowDeleteTagConfirm] = useState(false);
  const [tagToDelete, setTagToDelete] = useState<{ id: string; name: string } | null>(null);
  const [tagDeleteError, setTagDeleteError] = useState<string | null>(null);
  const [createTagError, setCreateTagError] = useState<string | null>(null);
  const [tagDropdownOpen, setTagDropdownOpen] = useState(false);
  const [tagSearch, setTagSearch] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createTagInputRef = useRef<HTMLInputElement>(null);
  const tagDropdownRef = useRef<HTMLDivElement>(null);

  // Close tag dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (tagDropdownRef.current && !tagDropdownRef.current.contains(event.target as Node)) {
        setTagDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const queryClient = useQueryClient();
  const { user } = useAuth();
  const navigate = useNavigate();

  const canDelete = user && hasPermission(user.role, 'delete_packet');
  const canManageTags = user && hasPermission(user.role, 'create_tag');
  const canDeleteTagPermission = user && hasPermission(user.role, 'delete_tag');

  const { data: recentPackets } = useQuery({
    queryKey: ['packets-recent'],
    queryFn: () => packetsApi.list({ page: 1, page_size: 5 }),
  });

  const { data: tags } = useQuery({
    queryKey: ['tags'],
    queryFn: () => tagsApi.list(),
  });

  const { data: recentTags } = useQuery({
    queryKey: ['tags-recent'],
    queryFn: () => tagsApi.list({ limit: 10 }),
  });

  const uploadMutation = useMutation({
    mutationFn: (formData: FormData) => packetsApi.upload(formData, hiddenFromRoles, selectedTags),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packets'] });
      queryClient.invalidateQueries({ queryKey: ['packets-recent'] });
      setFile(null);
      setDescription('');
      setHiddenFromRoles([]);
      setSelectedTags([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
    },
  });

  const deletePacketMutation = useMutation({
    mutationFn: (id: string) => packetsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['packets'] });
      queryClient.invalidateQueries({ queryKey: ['packets-recent'] });
      setShowDeleteConfirm(false);
      setPacketToDelete(null);
      setDeleteError(null);
    },
    onError: (error: any) => {
      setDeleteError(error.response?.data?.detail || '删除失败');
    },
  });

  const handleDeleteClick = (packet: { id: string; filename: string }) => {
    setPacketToDelete(packet);
    setDeleteError(null);
    setShowDeleteConfirm(true);
  };

  const handleTagDeleteClick = (tag: { id: string; name: string }) => {
    setTagToDelete(tag);
    setTagDeleteError(null);
    setShowDeleteTagConfirm(true);
  };

  const createTagMutation = useMutation({
    mutationFn: (name: string) => tagsApi.create({ name }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
      queryClient.invalidateQueries({ queryKey: ['tags-recent'] });
      setCreateTagError(null);
      if (createTagInputRef.current) createTagInputRef.current.value = '';
    },
    onError: (error: any) => {
      setCreateTagError(error.response?.data?.detail || '创建失败');
    },
  });

  const deleteTagMutation = useMutation({
    mutationFn: (id: string) => tagsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tags'] });
      queryClient.invalidateQueries({ queryKey: ['tags-recent'] });
      setShowDeleteTagConfirm(false);
      setTagToDelete(null);
      setTagDeleteError(null);
    },
    onError: (error: any) => {
      setTagDeleteError(error.response?.data?.detail || '删除失败');
    },
  });

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const droppedFile = e.dataTransfer.files[0];
      if (droppedFile.name.match(/\.(pcap|pcapng|cap)$/i)) {
        setFile(droppedFile);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('description', description);
    uploadMutation.mutate(formData);
  };

  const formatSize = (bytes: number) => {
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">数据管理</h1>
        <p className="text-sm text-slate-500 mt-1">上传数据包和管理标签</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload Section */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <CloudUpload className="w-5 h-5 text-cyan-500" />
              上传数据包
            </h2>
          </div>

          <form onSubmit={handleSubmit} className="p-5 space-y-5">
            {/* Drag & Drop Zone */}
            <div
              onDragEnter={handleDrag}
              onDragLeave={handleDrag}
              onDragOver={handleDrag}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200",
                dragActive
                  ? "border-cyan-500 bg-cyan-50 dark:bg-cyan-900/20"
                  : "border-slate-200 dark:border-slate-700 hover:border-cyan-400 hover:bg-slate-50 dark:hover:bg-slate-800/50",
                file && "border-green-500 bg-green-50 dark:bg-green-900/20"
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pcap,.pcapng,.cap"
                onChange={handleFileChange}
                className="hidden"
              />

              {file ? (
                <div className="space-y-2">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/30">
                    <Check className="w-6 h-6 text-green-600" />
                  </div>
                  <div className="font-medium text-slate-900 dark:text-white">{file.name}</div>
                  <div className="text-sm text-slate-500">{formatSize(file.size)}</div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFile(null);
                      if (fileInputRef.current) fileInputRef.current.value = '';
                    }}
                    className="text-sm text-red-500 hover:text-red-600"
                  >
                    移除文件
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800">
                    <Upload className="w-6 h-6 text-slate-400" />
                  </div>
                  <div className="font-medium text-slate-700 dark:text-slate-300">
                    拖放文件到此处 或 点击选择
                  </div>
                  <div className="text-sm text-slate-400">
                    支持 .pcap, .pcapng, .cap 格式
                  </div>
                </div>
              )}
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label htmlFor="description" className="text-sm font-medium text-slate-700 dark:text-slate-300">
                描述 (可选)
              </Label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="添加数据包描述..."
                className={cn(
                  "w-full min-h-[100px] p-3 rounded-lg border border-slate-200 dark:border-slate-700",
                  "bg-white dark:bg-slate-800",
                  "focus:ring-2 focus:ring-cyan-500 focus:border-transparent",
                  "resize-none text-sm"
                )}
              />
            </div>

            {/* Tags Selection */}
            <div className="space-y-2" ref={tagDropdownRef}>
              <Label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                标签
              </Label>
              <div className="relative">
                {/* Selected Tags Display */}
                <button
                  type="button"
                  onClick={() => setTagDropdownOpen(!tagDropdownOpen)}
                  className={cn(
                    "w-full min-h-[40px] px-3 py-2 rounded-lg border bg-white dark:bg-slate-800",
                    "border-slate-200 dark:border-slate-700",
                    "hover:border-cyan-400 dark:hover:border-cyan-600",
                    "focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent",
                    "transition-all text-left"
                  )}
                >
                  {selectedTags.length === 0 ? (
                    <span className="text-slate-400 text-sm">选择标签...</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 items-center">
                      {selectedTags.slice(0, 3).map((tagName) => (
                        <Badge
                          key={tagName}
                          variant="secondary"
                          className="bg-cyan-50 dark:bg-cyan-900/20 text-cyan-700 dark:text-cyan-400 border border-cyan-200 dark:border-cyan-800"
                        >
                          {tagName}
                          <span
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTags(selectedTags.filter((t) => t !== tagName));
                            }}
                            className="ml-1 cursor-pointer hover:text-red-500"
                          >
                            <X className="w-3 h-3 inline" />
                          </span>
                        </Badge>
                      ))}
                      {selectedTags.length > 3 && (
                        <Badge variant="outline" className="text-slate-500">
                          +{selectedTags.length - 3}
                        </Badge>
                      )}
                    </div>
                  )}
                </button>

                {/* Dropdown Arrow */}
                <ChevronDown
                  className={cn(
                    "absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 transition-transform",
                    tagDropdownOpen && "rotate-180"
                  )}
                />

                {/* Dropdown Panel */}
                {tagDropdownOpen && (
                  <div className="absolute z-50 w-full mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg max-h-[280px] overflow-hidden">
                    {/* Search Input */}
                    <div className="p-2 border-b border-slate-100 dark:border-slate-800">
                      <div className="relative">
                        <input
                          type="text"
                          placeholder="搜索标签..."
                          value={tagSearch}
                          onChange={(e) => setTagSearch(e.target.value)}
                          className={cn(
                            "w-full h-9 pl-9 pr-3 rounded-md text-sm",
                            "bg-slate-50 dark:bg-slate-800",
                            "border border-slate-200 dark:border-slate-700",
                            "focus:outline-none focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
                          )}
                          onClick={(e) => e.stopPropagation()}
                        />
                        <TagIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                      </div>
                    </div>

                    {/* Tag List */}
                    <div className="max-h-[200px] overflow-y-auto p-1">
                      {tags && tags.length > 0 ? (
                        (() => {
                          const filteredTags = tags.filter((t: { id: string; name: string }) =>
                            t.name.toLowerCase().includes(tagSearch.toLowerCase())
                          );
                          const selectedFiltered = filteredTags.filter((t: { id: string; name: string }) =>
                            selectedTags.includes(t.name)
                          );
                          const unselectedFiltered = filteredTags.filter((t: { id: string; name: string }) =>
                            !selectedTags.includes(t.name)
                          );

                          return (
                            <>
                              {/* Selected Tags Section */}
                              {selectedFiltered.length > 0 && (
                                <div className="mb-1">
                                  <div className="px-2 py-1 text-xs font-medium text-slate-400 uppercase">
                                    已选择 ({selectedFiltered.length})
                                  </div>
                                  {selectedFiltered.map((tag: { id: string; name: string }) => (
                                    <div
                                      key={tag.id}
                                      onClick={() => setSelectedTags(selectedTags.filter((t) => t !== tag.name))}
                                      className={cn(
                                        "flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer",
                                        "bg-cyan-50 dark:bg-cyan-900/20 text-cyan-700 dark:text-cyan-400"
                                      )}
                                    >
                                      <Check className="w-4 h-4" />
                                      <span className="text-sm flex-1">{tag.name}</span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Available Tags Section */}
                              {unselectedFiltered.length > 0 && (
                                <div>
                                  {selectedFiltered.length > 0 && (
                                    <div className="px-2 py-1 text-xs font-medium text-slate-400 uppercase">
                                      可选择
                                    </div>
                                  )}
                                  {unselectedFiltered.map((tag: { id: string; name: string }) => (
                                    <div
                                      key={tag.id}
                                      onClick={() => setSelectedTags([...selectedTags, tag.name])}
                                      className={cn(
                                        "flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer",
                                        "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                                      )}
                                    >
                                      <div className="w-4 h-4 rounded border border-slate-300 dark:border-slate-600" />
                                      <span className="text-sm flex-1">{tag.name}</span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {filteredTags.length === 0 && (
                                <div className="text-center py-4 text-slate-400 text-sm">
                                  未找到匹配的标签
                                </div>
                              )}
                            </>
                          );
                        })()
                      ) : (
                        <div className="text-center py-4 text-slate-400 text-sm">
                          <TagIcon className="w-8 h-8 mx-auto mb-2 opacity-50" />
                          <p>暂无标签，请在右侧创建</p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Visibility Configuration */}
            {user && user.role !== 'readonly' && (
              <div className="space-y-2">
                <Label className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  可见性配置
                </Label>
                <p className="text-xs text-slate-500">
                  选择哪些角色将无法查看此数据包
                </p>
                <div className="flex flex-wrap gap-2">
                  {getAvailableRoles(user.role).map((role) => (
                    <label
                      key={role}
                      className={cn(
                        "inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border cursor-pointer transition-all",
                        hiddenFromRoles.includes(role)
                          ? "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400"
                          : "bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-cyan-400"
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={hiddenFromRoles.includes(role)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setHiddenFromRoles([...hiddenFromRoles, role]);
                          } else {
                            setHiddenFromRoles(hiddenFromRoles.filter(r => r !== role));
                          }
                        }}
                        className="sr-only"
                      />
                      {role === 'power_user' ? '高级用户' : role === 'user' ? '普通用户' : '只读用户'}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Upload Button */}
            <Button
              type="submit"
              disabled={!file || uploadMutation.isPending}
              className="w-full h-11"
            >
              {uploadMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  上传中...
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 mr-2" />
                  上传数据包
                </>
              )}
            </Button>

            {uploadMutation.isSuccess && (
              <div className="p-3 rounded-lg bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
                <div className="flex items-center gap-2 text-green-700 dark:text-green-400 text-sm">
                  <Check className="w-4 h-4" />
                  上传成功！
                </div>
              </div>
            )}

            {uploadMutation.isError && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                <div className="flex items-center gap-2 text-red-700 dark:text-red-400 text-sm">
                  <AlertCircle className="w-4 h-4" />
                  上传失败，请重试
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Tags Management */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col h-full">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <TagIcon className="w-5 h-5 text-cyan-500" />
              标签管理
            </h2>
          </div>

          <div className="p-5 flex flex-col gap-5 flex-1 min-h-0">
            {/* Create Tag */}
            {canManageTags && (
              <div className="space-y-3">
                <Label className="text-sm font-medium text-slate-700 dark:text-slate-300">创建新标签</Label>
                <div className="flex gap-2">
                  <Input
                    ref={createTagInputRef}
                    placeholder="输入标签名称"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && createTagInputRef.current?.value.trim()) {
                        createTagMutation.mutate(createTagInputRef.current.value.trim());
                      }
                    }}
                    className="h-10"
                  />
                  <Button
                    onClick={() => {
                      if (createTagInputRef.current?.value.trim()) {
                        createTagMutation.mutate(createTagInputRef.current.value.trim());
                      }
                    }}
                    disabled={createTagMutation.isPending}
                    className="h-10 px-4"
                  >
                    <Plus className="w-4 h-4 mr-1" />
                    创建
                  </Button>
                </div>
                {createTagError && (
                  <div className="text-sm text-red-600 dark:text-red-400">
                    {createTagError}
                  </div>
                )}
              </div>
            )}

            {/* Tags List */}
            <div className="flex flex-col flex-1 min-h-0 gap-2">
              <div className="text-sm font-medium text-slate-500">现有标签 ({tags?.length || 0})</div>
              <div className="flex-1 min-h-0 overflow-y-auto flex flex-wrap content-start gap-2">
                {recentTags && recentTags.length > 0 ? (
                  recentTags.map((tag) => (
                    <div
                      key={tag.id}
                      className="group inline-flex items-center gap-1.5 pl-2.5 pr-1 py-1 rounded-md bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 hover:border-cyan-300 dark:hover:border-cyan-800 transition-colors"
                    >
                      <TagIcon className="w-3 h-3 text-cyan-500" />
                      <span className="text-sm text-slate-700 dark:text-slate-300">{tag.name}</span>
                      {canDeleteTagPermission && user && canDeleteTag(tag.created_by, tag.created_by_role, user.id, user.role) && (
                        <button
                          type="button"
                          onClick={() => handleTagDeleteClick({ id: tag.id, name: tag.name })}
                          disabled={deleteTagMutation.isPending}
                          className="ml-0.5 p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                          title="删除标签"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="w-full text-center py-8 text-slate-400">
                    <TagIcon className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">暂无标签</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Packets */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <h2 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <FileSearch className="w-5 h-5 text-cyan-500" />
            最近上传
          </h2>
          <Button variant="ghost" size="sm" onClick={() => navigate('/packets')}>
            查看全部
          </Button>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-700">
          {recentPackets?.items && recentPackets.items.length > 0 ? (
            recentPackets.items.map((packet) => (
              <div
                key={packet.id}
                className="flex items-center justify-between px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-cyan-100 dark:bg-cyan-900/30 flex items-center justify-center">
                    <FileText className="w-5 h-5 text-cyan-600" />
                  </div>
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white text-sm">{packet.filename}</div>
                    <div className="text-xs text-slate-400">
                      {formatSize(packet.file_size)} · {packet.uploaded_by_username || '-'} · {formatDate(packet.created_at)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {packet.tags.slice(0, 2).map((tag, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-700 text-xs text-slate-600 dark:text-slate-300"
                    >
                      {tag}
                    </span>
                  ))}
                  {canDelete && user && canDeletePacket(packet.uploaded_by, packet.uploaded_by_role, user.id, user.role) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteClick({ id: packet.id, filename: packet.filename })}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="text-center py-12 text-slate-400">
              <FileSearch className="w-12 h-12 mx-auto mb-3 opacity-30" />
              <p>暂无上传记录</p>
            </div>
          )}
        </div>
      </div>

      {/* Delete Packet Confirmation Dialog */}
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
                  确定要删除数据包 &quot;<span className="font-medium text-slate-700 dark:text-slate-300">{packetToDelete?.filename}</span>&quot; 吗？此操作无法撤销。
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
              onClick={() => {
                if (packetToDelete) {
                  deletePacketMutation.mutate(packetToDelete.id);
                }
              }}
              disabled={deletePacketMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {deletePacketMutation.isPending ? '删除中...' : '确认删除'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Tag Confirmation Dialog */}
      <Dialog open={showDeleteTagConfirm} onOpenChange={setShowDeleteTagConfirm}>
        <DialogContent className="!p-0 overflow-hidden">
          <div className="p-6">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
                  确认删除标签
                </h3>
                <p className="mt-2 text-sm text-slate-500">
                  确定要删除标签 &quot;<span className="font-medium text-slate-700 dark:text-slate-300">{tagToDelete?.name}</span>&quot; 吗？此操作无法撤销。
                </p>
                {tagDeleteError && (
                  <div className="mt-3 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800">
                    <p className="text-sm text-red-600 dark:text-red-400">{tagDeleteError}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
          <DialogFooter className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-700">
            <Button
              variant="outline"
              onClick={() => {
                setShowDeleteTagConfirm(false);
                setTagToDelete(null);
                setTagDeleteError(null);
              }}
            >
              取消
            </Button>
            <Button
              onClick={() => {
                if (tagToDelete) {
                  deleteTagMutation.mutate(tagToDelete.id);
                }
              }}
              disabled={deleteTagMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleteTagMutation.isPending ? '删除中...' : '确认删除'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
