import React, { useState, useEffect } from 'react';

interface ApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ApiKeyModal: React.FC<ApiKeyModalProps> = ({ isOpen, onClose }) => {
  const [key, setKey] = useState('');

  useEffect(() => {
    if (isOpen) {
      setKey(localStorage.getItem('gemini_api_key') || '');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = () => {
    if (!key.trim()) {
      alert('Vui lòng nhập API Key hợp lệ.');
      return;
    }
    localStorage.setItem('gemini_api_key', key.trim());
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white p-6 rounded-xl shadow-xl max-w-md w-full">
        <h2 className="text-xl font-bold mb-4 text-gray-800">Cấu hình Gemini API Key</h2>
        <div className="text-sm text-gray-600 mb-4 space-y-2">
          <p>Để sử dụng tính năng AI của ứng dụng, bạn cần cung cấp Gemini API Key của riêng mình.</p>
          <p className="font-semibold">Cách lấy Key miễn phí:</p>
          <ol className="list-decimal pl-5 space-y-1">
            <li>Truy cập <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">Google AI Studio</a>.</li>
            <li>Đăng nhập bằng tài khoản Google của bạn.</li>
            <li>Nhấn nút <strong>Create API Key</strong>.</li>
            <li>Copy mã key và dán vào ô bên dưới.</li>
          </ol>
        </div>
        <input
          type="password"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="Nhập API Key của bạn..."
          className="w-full border border-gray-300 rounded-lg p-3 mb-6 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg font-medium transition-colors">
            Đóng
          </button>
          <button onClick={handleSave} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium transition-colors">
            Lưu Key
          </button>
        </div>
      </div>
    </div>
  );
};

export default ApiKeyModal;
