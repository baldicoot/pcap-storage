import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { packetsApi } from '@/api/packets';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState('');
  const navigate = useNavigate();

  const uploadMutation = useMutation({
    mutationFn: (formData: FormData) => packetsApi.upload(formData),
    onSuccess: () => {
      alert('上传成功');
      navigate('/packets');
    },
    onError: () => {
      alert('上传失败');
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('description', description);
    uploadMutation.mutate(formData);
  };

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold mb-6">上传数据包</h1>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2">
          <Label>选择文件</Label>
          <Input
            type="file"
            accept=".pcap,.pcapng,.cap"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />
        </div>
        <div className="space-y-2">
          <Label>描述</Label>
          <textarea
            className="w-full min-h-[100px] p-2 border rounded-md"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
        <Button type="submit" disabled={!file || uploadMutation.isPending}>
          {uploadMutation.isPending ? '上传中...' : '上传'}
        </Button>
      </form>
    </div>
  );
}
