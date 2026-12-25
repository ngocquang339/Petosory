import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  Sparkles,
  Image as ImageIcon,
  Wand2,
  CheckCircle2,
  RefreshCw,
  VideoOff,
  PawPrint,
  AlertTriangle,
} from 'lucide-react';
import Modal from '../common/Modal';
import Button from '../common/Button';
import {
  AI_PET_STYLES,
  compressPetPhotoFile,
  petAvatarAiService,
} from '../../services/petAvatarAiService';

/**
 * Dual-Mode Pet Avatar Studio (2 Completely Independent Flows):
 *  - Tab 1: Ảnh thật của bé (Real Photo via Live Camera / Gallery — independent of AI)
 *  - Tab 2: Tạo ảnh thú cưng ảo bằng Gemini AI (Pure Text-to-Image from Pet Profile: species, breed, age, weight, gender + optional appearance description — NO real photo needed!)
 */
export const PetAvatarStudioModal = ({ isOpen, onClose, pet, onSaveAvatar }) => {
  const [activeStudioTab, setActiveStudioTab] = useState('ai'); // 'ai' | 'real'
  const [realPhoto, setRealPhoto] = useState(pet?.realPhoto || '');
  const [aiAvatarUrl, setAiAvatarUrl] = useState(pet?.aiAvatarUrl || '');
  const [selectedStyle, setSelectedStyle] = useState(pet?.aiStyle || 'chibi');
  const [appearancePrompt, setAppearancePrompt] = useState(pet?.aiAppearancePrompt || '');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [aiStatusMsg, setAiStatusMsg] = useState('');
  const [aiEngine, setAiEngine] = useState('');
  const [geminiNotice, setGeminiNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Live Camera state (only for Tab "Ảnh thật")
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const galleryInputRef = useRef(null);
  const nativeCameraInputRef = useRef(null);

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (isOpen && pet) {
      setRealPhoto(pet.realPhoto || '');
      setAiAvatarUrl(pet.aiAvatarUrl || '');
      setSelectedStyle(pet.aiStyle || 'chibi');
      setAppearancePrompt(pet.aiAppearancePrompt || '');
      setActiveStudioTab(pet.avatarMode === 'real_photo' ? 'real' : 'ai');
      setErrorMsg('');
      setAiStatusMsg('');
      setGeminiNotice('');
    }
    if (!isOpen) stopCameraStream();
    return () => stopCameraStream();
  }, [isOpen, pet]);

  const handleOpenCamera = async () => {
    setErrorMsg('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      nativeCameraInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      nativeCameraInputRef.current?.click();
    }
  };

  const handleSnapWebcamPhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const side = Math.min(video.videoWidth, video.videoHeight);
    const sx = Math.floor((video.videoWidth - side) / 2);
    const sy = Math.floor((video.videoHeight - side) / 2);
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 640;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, sx, sy, side, side, 0, 0, 640, 640);
    setRealPhoto(canvas.toDataURL('image/jpeg', 0.86));
    stopCameraStream();
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    try {
      const compressed = await compressPetPhotoFile(file, 720);
      setRealPhoto(compressed);
    } catch (err) {
      setErrorMsg(err?.message || 'Không thể đọc ảnh đã chọn.');
    }
  };

  // Pure Text-to-Image Gemini AI generation using ONLY the pet's profile info (NO real photo needed!)
  const handleGenerateAiAvatar = async () => {
    setErrorMsg('');
    setAiStatusMsg('');
    setGeminiNotice('');
    setGenerating(true);
    try {
      const result = await petAvatarAiService.generateVirtualPetAvatar({
        style: selectedStyle,
        petName: pet?.name || 'Bé cưng',
        petType: pet?.type || 'dog',
        breed: pet?.breed || '',
        age: pet?.age || '',
        weight: pet?.weight || '',
        gender: pet?.gender || '',
        appearancePrompt: appearancePrompt.trim(),
      });
      setAiAvatarUrl(result.aiAvatarUrl);
      setAiEngine(result.engine || '');
      setAiStatusMsg(result.summary);
      if (result.engine !== 'gemini-ai') {
        if (result.missingGeminiKey) {
          setGeminiNotice(
            'Chưa tìm thấy GEMINI_API_KEY trong file .env — hiện đang hiển thị bản vẽ minh họa dự phòng. Hãy thêm GEMINI_API_KEY=... vào .env (không cần khởi động lại server) rồi bấm Tạo lại để gọi trực tiếp Google Gemini AI!'
          );
        } else if (result.geminiError) {
          setGeminiNotice(`Google Gemini API chưa trả về ảnh (${result.geminiError}). Đang hiển thị bản minh họa dự phòng.`);
        }
      }
    } catch (err) {
      setErrorMsg(err?.message || 'Không thể tạo ảnh thú cưng ảo AI lúc này.');
    } finally {
      setGenerating(false);
    }
  };

  const handleApplyMode = async (modeToSave) => {
    if (!pet || !onSaveAvatar) return;
    if (modeToSave === 'real_photo' && !realPhoto) {
      setErrorMsg('Vui lòng chụp ảnh hoặc chọn ảnh thật của bé trước khi lưu.');
      return;
    }
    if (modeToSave === 'ai_virtual' && !aiAvatarUrl) {
      setErrorMsg('Vui lòng bấm "Tạo ảnh thú cưng ảo bằng Gemini AI" trước khi áp dụng.');
      return;
    }
    setSaving(true);
    try {
      await onSaveAvatar({
        avatarMode: modeToSave,
        realPhoto: realPhoto || '',
        aiAvatarUrl: aiAvatarUrl || '',
        aiStyle: selectedStyle,
        aiAppearancePrompt: appearancePrompt.trim(),
        avatar:
          modeToSave === 'real_photo' && realPhoto
            ? realPhoto
            : modeToSave === 'ai_virtual' && aiAvatarUrl
            ? aiAvatarUrl
            : pet.avatar,
      });
      stopCameraStream();
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Không thể lưu thiết lập hiển thị của bé.');
    } finally {
      setSaving(false);
    }
  };

  const speciesLabel = String(pet?.type || '').toLowerCase().includes('cat') ? 'Mèo' : 'Chó';

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        stopCameraStream();
        onClose();
      }}
      title={`Ảnh thật & Tạo thú cưng ảo Gemini AI — Bé ${pet?.name || ''}`}
      maxWidth="max-w-2xl"
    >
      <div className="space-y-4 text-xs" data-testid="pet-avatar-studio-modal">
        {/* Clean 2-Tab Switcher separating the 2 independent flows */}
        <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            data-testid="pet-studio-tab-ai"
            onClick={() => {
              stopCameraStream();
              setActiveStudioTab('ai');
              setErrorMsg('');
            }}
            className={`py-2.5 px-3 rounded-xl font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeStudioTab === 'ai'
                ? 'bg-gradient-to-r from-violet-600 to-orange-500 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Tạo thú cưng ảo (Gemini AI)</span>
          </button>

          <button
            type="button"
            data-testid="pet-studio-tab-real"
            onClick={() => {
              setActiveStudioTab('real');
              setErrorMsg('');
            }}
            className={`py-2.5 px-3 rounded-xl font-extrabold inline-flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeStudioTab === 'real'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60'
            }`}
          >
            <Camera className="w-4 h-4" />
            <span>Dùng ảnh thật của bé</span>
          </button>
        </div>

        {/* ==================== TAB 1: GEMINI AI TEXT-TO-IMAGE (FROM PET PROFILE ONLY) ==================== */}
        {activeStudioTab === 'ai' && (
          <div className="space-y-4" data-testid="pet-studio-ai-panel">
            {/* Auto-loaded Pet Profile Info sent to Gemini */}
            <div className="p-3.5 rounded-2xl bg-violet-50/70 dark:bg-violet-950/30 border border-violet-200/80 dark:border-violet-800/60 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <Wand2 className="w-4 h-4 text-violet-500" />
                  Thông tin hồ sơ bé gửi cho Gemini AI (không cần ảnh thật)
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-violet-100 dark:bg-violet-900 text-violet-700 dark:text-violet-300">
                  Gemini Text-to-Image
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold">
                  Tên: {pet?.name || 'Bé cưng'}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold">
                  Loài: {speciesLabel}
                </span>
                {pet?.breed && (
                  <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold">
                    Giống: {pet.breed}
                  </span>
                )}
                {pet?.age && (
                  <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold">
                    Tuổi: {pet.age}
                  </span>
                )}
                {pet?.weight && (
                  <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold">
                    Cân nặng: {pet.weight}
                  </span>
                )}
                {pet?.gender && (
                  <span className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold">
                    Giới tính: {pet.gender}
                  </span>
                )}
              </div>
            </div>

            {/* Optional Extra Appearance Description */}
            <div className="space-y-1.5">
              <label
                htmlFor="pet-ai-appearance"
                className="block text-xs font-extrabold text-slate-700 dark:text-slate-200"
              >
                Mô tả thêm màu lông, ngoại hình hoặc phụ kiện (tùy chọn)
              </label>
              <input
                id="pet-ai-appearance"
                type="text"
                data-testid="pet-studio-appearance-input"
                value={appearancePrompt}
                onChange={(e) => setAppearancePrompt(e.target.value)}
                placeholder={`VD: ${speciesLabel === 'Mèo' ? 'Lông xám trắng, mắt tròn xanh biếc, đeo nơ đỏ' : 'Lông vàng nâu, tai cụp dễ thương, đeo khăn quàng cổ đỏ'}...`}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-violet-500"
              />
            </div>

            {/* 4 Art Styles */}
            <div className="space-y-2">
              <span className="block text-xs font-extrabold text-slate-700 dark:text-slate-200">
                Chọn phong cách vẽ AI
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {AI_PET_STYLES.map((st) => {
                  const active = selectedStyle === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      data-testid={`pet-studio-style-${st.id}`}
                      onClick={() => setSelectedStyle(st.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer space-y-0.5 ${
                        active
                          ? 'border-violet-500 bg-violet-50 dark:bg-violet-950/50 ring-1 ring-violet-400'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-violet-300'
                      }`}
                    >
                      <div className="font-extrabold text-slate-900 dark:text-white text-[11.5px]">{st.label}</div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">{st.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Generate AI Button (always enabled — no photo upload needed!) */}
            <button
              type="button"
              data-testid="pet-studio-generate-ai-btn"
              disabled={generating}
              onClick={handleGenerateAiAvatar}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-orange-500 hover:from-violet-700 hover:to-orange-600 text-white font-black inline-flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-50"
            >
              {generating ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Đang gọi Gemini AI tạo thú cưng ảo cho bé {pet?.name}...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{aiAvatarUrl ? 'Tạo lại ảnh thú cưng ảo bằng Gemini AI' : 'Tạo ảnh thú cưng ảo bằng Gemini AI'}</span>
                </>
              )}
            </button>

            {/* Generated AI Preview */}
            {aiAvatarUrl && (
              <div className="p-4 rounded-2xl bg-gradient-to-br from-violet-50/70 to-orange-50/60 dark:from-violet-950/30 dark:to-orange-950/20 border border-violet-200 dark:border-violet-800/60 flex flex-col sm:flex-row items-center gap-4">
                <img
                  src={aiAvatarUrl}
                  alt={`Thú cưng ảo AI bé ${pet?.name}`}
                  data-testid="pet-studio-ai-preview"
                  className="w-40 h-40 rounded-2xl object-cover border-2 border-violet-400 shadow-lg shrink-0"
                />
                <div className="space-y-2 flex-1 text-center sm:text-left">
                  {aiStatusMsg && (
                    <div
                      data-testid="pet-studio-ai-success"
                      className="text-emerald-700 dark:text-emerald-300 font-bold flex items-center justify-center sm:justify-start gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{aiStatusMsg}</span>
                    </div>
                  )}
                  {aiEngine === 'gemini-ai' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-black">
                      ✨ Tạo trực tiếp bằng Google Gemini AI
                    </span>
                  )}
                  {geminiNotice && (
                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-[11px] flex items-start gap-1.5 text-left">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                      <span>{geminiNotice}</span>
                    </div>
                  )}
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      icon={CheckCircle2}
                      data-testid="pet-studio-save-ai-btn"
                      loading={saving}
                      onClick={() => handleApplyMode('ai_virtual')}
                    >
                      Áp dụng ảnh AI này cho bé {pet?.name}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ==================== TAB 2: REAL PHOTO (CAMERA / GALLERY — INDEPENDENT OF AI) ==================== */}
        {activeStudioTab === 'real' && (
          <div className="space-y-4" data-testid="pet-studio-real-panel">
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-sky-500" />
                  <span>Tải hoặc chụp ảnh thật của bé {pet?.name}</span>
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Ảnh thật sẽ hiển thị trực tiếp lên sân khấu Tình trạng Pet kèm hiệu ứng cảm xúc (vui, buồn ngủ, cần khám...) và tương tác xoa đầu.
                </p>
              </div>

              <input
                ref={galleryInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                data-testid="pet-studio-file-input"
                onChange={handleFileSelected}
                className="hidden"
              />
              <input
                ref={nativeCameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                data-testid="pet-studio-camera-input"
                onChange={handleFileSelected}
                className="hidden"
              />

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="pet-studio-open-camera-btn"
                  onClick={handleOpenCamera}
                  className="px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Camera className="w-4 h-4" /> Chụp ảnh bằng Camera
                </button>
                <button
                  type="button"
                  data-testid="pet-studio-upload-btn"
                  onClick={() => galleryInputRef.current?.click()}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-sky-400 text-slate-700 dark:text-slate-200 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-sky-500" /> Chọn ảnh từ máy / thư viện
                </button>
              </div>

              {cameraActive && (
                <div className="p-3 rounded-2xl bg-slate-950 border border-slate-700 space-y-2.5 text-center">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full max-w-xs aspect-square mx-auto rounded-2xl object-cover border-2 border-sky-400"
                  />
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleSnapWebcamPhoto}
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-black inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Camera className="w-4 h-4" /> Chụp ngay
                    </button>
                    <button
                      type="button"
                      onClick={stopCameraStream}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <VideoOff className="w-4 h-4" /> Tắt camera
                    </button>
                  </div>
                </div>
              )}

              {realPhoto && (
                <div className="pt-2 flex flex-col sm:flex-row items-center gap-4">
                  <img
                    src={realPhoto}
                    alt={`Ảnh thật bé ${pet?.name}`}
                    data-testid="pet-studio-real-preview"
                    className="w-40 h-40 rounded-2xl object-cover border-2 border-sky-400 shadow-md shrink-0"
                  />
                  <div className="space-y-2 text-center sm:text-left">
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Ảnh thật của bé {pet?.name} đã sẵn sàng!
                    </p>
                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      icon={CheckCircle2}
                      data-testid="pet-studio-save-real-btn"
                      loading={saving}
                      onClick={() => handleApplyMode('real_photo')}
                    >
                      Dùng ảnh thật này cho bé {pet?.name}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {errorMsg && (
          <p className="text-xs font-bold text-rose-600 dark:text-rose-400">{errorMsg}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            data-testid="pet-studio-reset-default-btn"
            disabled={saving}
            onClick={() => handleApplyMode('default_2d')}
            className="text-[11px] font-bold text-slate-500 hover:text-orange-600 inline-flex items-center gap-1 cursor-pointer"
          >
            <PawPrint className="w-3.5 h-3.5" /> Quay về hoạt họa 2D mặc định
          </button>
          <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={saving}>
            Đóng
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default PetAvatarStudioModal;
