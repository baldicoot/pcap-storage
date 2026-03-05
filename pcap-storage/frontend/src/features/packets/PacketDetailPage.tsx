import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { packetsApi } from '@/api/packets';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function PacketDetailPage() {
  const { id } = useParams();

  const { data: packet, isLoading } = useQuery({
    queryKey: ['packet', id],
    queryFn: () => packetsApi.getById(id!),
    enabled: !!id,
  });

  if (isLoading) return <div>加载中...</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">{packet?.filename}</h1>
        <Button asChild>
          <a href={`${import.meta.env.VITE_API_URL}/api/v1/packets/${id}/download`} download>
            下载
          </a>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>文件信息</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p><span className="font-medium">大小:</span> {packet?.file_size} bytes</p>
            <p><span className="font-medium">校验和:</span> {packet?.checksum}</p>
            <p><span className="font-medium">上传者:</span> {packet?.uploaded_by}</p>
            <p><span className="font-medium">时间:</span> {new Date(packet?.created_at || '').toLocaleString()}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>描述</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-gray-600">{packet?.description || '无描述'}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
