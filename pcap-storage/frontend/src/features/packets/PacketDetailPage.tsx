import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { packetsApi } from '@/api/packets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Download } from 'lucide-react';

export function PacketDetailPage() {
  const { id } = useParams();

  const { data: packet, isLoading } = useQuery({
    queryKey: ['packet', id],
    queryFn: () => packetsApi.getById(id!),
    enabled: !!id,
  });

  if (isLoading) return <div className="flex items-center justify-center h-64">加载中...</div>;

  if (!packet) return <div className="text-center py-12 text-slate-400">数据包不存在</div>;

  const handleDownload = () => {
    window.open(`/api/v1/packets/${id}/download`, '_blank');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{packet.filename}</h1>
        <Button onClick={handleDownload}>
          <Download className="w-4 h-4 mr-2" />
          下载
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>文件信息</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-slate-500">大小</span>
              <span className="font-medium">{packet.file_size} bytes</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">校验和</span>
              <span className="font-mono text-sm">{packet.checksum || '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">上传者</span>
              <span className="font-medium">{packet.uploaded_by_username || '-'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">上传时间</span>
              <span className="font-medium">
                {new Date(packet.created_at).toLocaleString('zh-CN')}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>标签</CardTitle>
          </CardHeader>
          <CardContent>
            {packet.tags && packet.tags.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {packet.tags.map((tag, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 dark:bg-slate-700 text-sm"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-slate-400">无标签</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>描述</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-slate-600 dark:text-slate-300">
            {packet.description || '无描述'}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
