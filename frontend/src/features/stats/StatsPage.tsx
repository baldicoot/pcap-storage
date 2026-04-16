import { useQuery } from '@tanstack/react-query';
import { statsApi } from '@/api/stats';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import {
  FileSearch, Tags, Users, HardDrive, Clock, Download, Upload, Trash2,
  UserPlus, UserCheck, Shield, Activity
} from 'lucide-react';

export function StatsPage() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ['stats'],
    queryFn: () => statsApi.get(),
  });

  const { user } = useAuth();

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      // Less than 1MB, show in KB
      return (bytes / 1024).toFixed(2) + ' KB';
    } else if (bytes < 1024 * 1024 * 1024) {
      // Less than 1GB, show in MB
      return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    } else if (bytes < 1024 * 1024 * 1024 * 1024) {
      // Less than 1TB, show in GB
      return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
    } else {
      // 1TB or more, show in TB
      return (bytes / (1024 * 1024 * 1024 * 1024)).toFixed(2) + ' TB';
    }
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getActionIcon = (action: string) => {
    switch (action) {
      case 'upload_packet': return <Upload className="w-4 h-4 text-cyan-400" />;
      case 'delete_packet': return <Trash2 className="w-4 h-4 text-red-400" />;
      case 'download_packet': return <Download className="w-4 h-4 text-blue-400" />;
      case 'create_user': return <UserPlus className="w-4 h-4 text-green-400" />;
      case 'enable_user': return <UserCheck className="w-4 h-4 text-green-400" />;
      case 'disable_user': return <Shield className="w-4 h-4 text-orange-400" />;
      case 'login': return <Activity className="w-4 h-4 text-purple-400" />;
      default: return <Activity className="w-4 h-4 text-slate-400" />;
    }
  };

  const getActionText = (action: string) => {
    const actionMap: Record<string, string> = {
      'upload_packet': '上传数据包',
      'delete_packet': '删除数据包',
      'download_packet': '下载数据包',
      'create_user': '创建用户',
      'delete_user': '删除用户',
      'enable_user': '启用用户',
      'disable_user': '禁用用户',
      'login': '登录',
      'logout': '登出',
      'create_tag': '创建标签',
      'delete_tag': '删除标签',
      'add_tag_to_packet': '添加标签',
      'remove_tag_from_packet': '移除标签',
    };
    return actionMap[action] || action;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">数据统计</h1>
          <p className="text-sm text-slate-500 mt-1">实时系统概览</p>
        </div>
        <div className="text-sm text-slate-400">
          欢迎, <span className="font-medium text-cyan-500">{user?.username}</span>
        </div>
      </div>

      {/* Main Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-slate-900 to-slate-800 p-5 text-white">
          <div className="absolute top-0 right-0 w-24 h-24 bg-cyan-500/10 rounded-full -mr-12 -mt-12" />
          <div className="relative">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-cyan-500/20">
                <FileSearch className="w-5 h-5 text-cyan-400" />
              </div>
              <span className="text-sm text-slate-300">数据包总数</span>
            </div>
            <div className="text-3xl font-bold">{stats?.total_packets || 0}</div>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-indigo-900 to-indigo-800 p-5 text-white">
          <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/10 rounded-full -mr-12 -mt-12" />
          <div className="relative">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-indigo-500/20">
                <HardDrive className="w-5 h-5 text-indigo-400" />
              </div>
              <span className="text-sm text-indigo-200">存储总量</span>
            </div>
            <div className="text-3xl font-bold">{formatSize(stats?.total_size_bytes || 0)}</div>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-emerald-900 to-emerald-800 p-5 text-white">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/10 rounded-full -mr-12 -mt-12" />
          <div className="relative">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-emerald-500/20">
                <Tags className="w-5 h-5 text-emerald-400" />
              </div>
              <span className="text-sm text-emerald-200">标签总数</span>
            </div>
            <div className="text-3xl font-bold">{stats?.total_tags || 0}</div>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-orange-900 to-orange-800 p-5 text-white">
          <div className="absolute top-0 right-0 w-24 h-24 bg-orange-500/10 rounded-full -mr-12 -mt-12" />
          <div className="relative">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 rounded-lg bg-orange-500/20">
                <Users className="w-5 h-5 text-orange-400" />
              </div>
              <span className="text-sm text-orange-200">用户总数</span>
            </div>
            <div className="text-3xl font-bold">{stats?.total_users || 0}</div>
          </div>
        </div>
      </div>

      {/* Second Row: Protocol Stats & Top Tags */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Protocol Distribution */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="font-semibold text-slate-900 dark:text-white">协议分布</h2>
            <p className="text-sm text-slate-500">数据包协议统计</p>
          </div>
          <div className="p-5 space-y-4">
            {stats?.protocol_stats?.map((protocol) => (
              <div key={protocol.protocol} className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700 dark:text-slate-300">{protocol.protocol}</span>
                  <span className="text-slate-500">{protocol.count} ({protocol.percentage}%)</span>
                </div>
                <div className="h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-500",
                      protocol.protocol === 'TCP' && 'bg-cyan-500',
                      protocol.protocol === 'UDP' && 'bg-blue-500',
                      protocol.protocol === 'ICMP' && 'bg-yellow-500',
                      protocol.protocol === 'HTTP' && 'bg-green-500',
                      protocol.protocol === 'DNS' && 'bg-purple-500',
                      protocol.protocol === 'Other' && 'bg-slate-400'
                    )}
                    style={{ width: `${Math.max(protocol.percentage, 2)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top Tags */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="font-semibold text-slate-900 dark:text-white">热门标签</h2>
            <p className="text-sm text-slate-500">使用最多的标签</p>
          </div>
          <div className="p-5">
            {stats?.top_tags && stats.top_tags.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {stats.top_tags.map((tag) => (
                  <div
                    key={tag.tag_id}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-sm"
                  >
                    <Tags className="w-3 h-3 text-cyan-500" />
                    <span className="text-slate-700 dark:text-slate-300">{tag.name}</span>
                    <span className="text-slate-400">({tag.usage_count})</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-slate-400 py-8">暂无标签数据</div>
            )}
          </div>
        </div>
      </div>

      {/* Third Row: User Stats & Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Packets by User */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="font-semibold text-slate-900 dark:text-white">用户贡献</h2>
            <p className="text-sm text-slate-500">各用户数据包统计</p>
          </div>
          <div className="p-5 space-y-4">
            {stats?.packets_by_user && stats.packets_by_user.length > 0 ? (
              stats.packets_by_user.slice(0, 5).map((user) => (
                <div key={user.user_id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center text-white text-sm font-medium">
                      {user.username.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-sm text-slate-700 dark:text-slate-300">{user.username}</span>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-medium text-slate-900 dark:text-white">{user.count}</div>
                    <div className="text-xs text-slate-400">{formatSize(user.total_size)}</div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center text-slate-400 py-8">暂无用户数据</div>
            )}
          </div>
        </div>

        {/* Operation Logs - Spans 2 columns */}
        <div className="lg:col-span-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">最近操作</h2>
              <p className="text-sm text-slate-500">最近3天内的操作日志</p>
            </div>
            <div className="flex items-center gap-2 text-sm text-slate-400">
              <Clock className="w-4 h-4" />
              <span>实时更新</span>
            </div>
          </div>
          <div className="p-5 max-h-80 overflow-y-auto">
            {stats?.operation_logs && stats.operation_logs.length > 0 ? (
              <div className="space-y-3">
                {stats.operation_logs.map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <div className="mt-0.5 p-1.5 rounded-md bg-white dark:bg-slate-700">
                      {getActionIcon(log.action)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900 dark:text-white text-sm">
                          {getActionText(log.action)}
                        </span>
                        <span className="text-slate-400 text-xs">
                          by {log.username}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {log.resource_name || log.details || `${log.resource_type}`}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400 whitespace-nowrap">
                      {formatTime(log.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-slate-400 py-12">
                <Activity className="w-12 h-12 mx-auto mb-3 opacity-30" />
                <p>暂无操作日志</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
