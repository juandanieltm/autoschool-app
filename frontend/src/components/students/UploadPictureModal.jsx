"use client";

import { useRef, useState, useEffect } from "react";
import { studentsService } from "@/services/students.service";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Camera, Upload, X, Check } from "lucide-react";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE_MB = 5;

function validateFile(file) {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return `Invalid file type. Only JPEG, PNG and WEBP are allowed.`;
  }
  if (file.size > MAX_SIZE_MB * 1024 * 1024) {
    return `File is too large. Maximum size is ${MAX_SIZE_MB} MB.`;
  }
  return null;
}

export default function UploadPictureModal({ student, onClose, onSuccess }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview]           = useState(null);
  const [isLoading, setIsLoading]       = useState(false);
  const [error, setError]               = useState("");
  const [cameraOpen, setCameraOpen]     = useState(false);
  const [videoReady, setVideoReady]     = useState(false);
  const [capturedBlob, setCapturedBlob] = useState(null);

  const fileInputRef = useRef(null);
  const videoRef     = useRef(null);
  const canvasRef    = useRef(null);
  const streamRef    = useRef(null);

  useEffect(() => {
    return () => {
      stopCamera();
      if (preview) URL.revokeObjectURL(preview);
    };
  }, []);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const validationError = validateFile(file);
    if (validationError) { setError(validationError); return; }
    setError("");
    setCapturedBlob(null);
    setSelectedFile(file);
    setPreview(URL.createObjectURL(file));
    stopCamera();
  }

  async function openCamera() {
    setError("");
    setCapturedBlob(null);
    setSelectedFile(null);
    setPreview(null);
    setVideoReady(false);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current.play().then(() => {
              setVideoReady(true);
            });
          };
        }
      }, 200);
    } catch (err) {
      setError("Could not access the camera. Please allow camera permissions and try again.");
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
    setVideoReady(false);
  }

  function capturePhoto() {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    if (!videoReady || video.videoWidth === 0) {
      setError("Camera is still loading, please wait and try again.");
      return;
    }

    canvas.width  = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);

    canvas.toBlob(
      (blob) => {
        if (!blob) { setError("Failed to capture. Please try again."); return; }
        const file = new File([blob], `capture-${Date.now()}.jpg`, { type: "image/jpeg" });
        setError("");
        setCapturedBlob(blob);
        setSelectedFile(file);
        setPreview(URL.createObjectURL(blob));
        stopCamera();
      },
      "image/jpeg",
      0.92
    );
  }

  async function handleSave() {
    if (!selectedFile) { setError("Please select or capture an image first."); return; }
    try {
      setIsLoading(true);
      setError("");
      const updated = await studentsService.uploadPicture(student.id, selectedFile);
      onSuccess(updated);
      onClose();
    } catch (err) {
      const msg = err.response?.data?.error || err.response?.data?.detail;
      setError(msg || "Upload failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  function clearSelection() {
    setSelectedFile(null);
    setCapturedBlob(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl p-6 space-y-5">

        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Profile Picture</h2>
            <p className="text-sm text-gray-500">{student.first_name} {student.last_name}</p>
          </div>
          <button onClick={onClose} className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition">
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {cameraOpen && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-black aspect-video flex items-center justify-center relative">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
              {!videoReady && (
                <div className="absolute inset-0 flex items-center justify-center text-white text-sm">
                  Starting camera...
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <Button onClick={capturePhoto} className="flex-1" disabled={!videoReady}>
                <Camera className="mr-2 h-4 w-4" />
                {videoReady ? "Take Photo" : "Loading..."}
              </Button>
              <Button variant="outline" onClick={stopCamera} className="flex-1">
                Cancel Camera
              </Button>
            </div>
          </div>
        )}

        <canvas ref={canvasRef} className="hidden" />

        {preview && !cameraOpen && (
          <div className="relative">
            <div className="overflow-hidden rounded-xl border border-gray-200 aspect-video flex items-center justify-center bg-gray-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={preview} alt="Preview" className="max-h-full max-w-full object-contain" />
            </div>
            <button onClick={clearSelection} className="absolute top-2 right-2 rounded-full bg-white/80 p-1 text-gray-600 hover:bg-white shadow">
              <X className="h-4 w-4" />
            </button>
            <p className="mt-1 text-center text-xs text-gray-400">
              {capturedBlob ? "Photo captured from webcam" : selectedFile?.name}
            </p>
          </div>
        )}

        {!preview && !cameraOpen && (
          <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 py-10 text-center">
            <div className="mb-3 rounded-full bg-gray-100 p-4">
              <Upload className="h-6 w-6 text-gray-400" />
            </div>
            <p className="text-sm text-gray-500">No image selected yet</p>
            <p className="text-xs text-gray-400 mt-1">JPEG, PNG or WEBP · max {MAX_SIZE_MB} MB</p>
          </div>
        )}

        {!cameraOpen && (
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" onClick={() => fileInputRef.current?.click()} disabled={isLoading}>
              <Upload className="mr-2 h-4 w-4" /> Select File
            </Button>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleFileChange} />
            <Button variant="outline" onClick={openCamera} disabled={isLoading}>
              <Camera className="mr-2 h-4 w-4" /> Use Camera
            </Button>
          </div>
        )}

        {!cameraOpen && (
          <div className="flex gap-3 pt-1">
            <Button variant="ghost" onClick={onClose} disabled={isLoading} className="flex-1">Cancel</Button>
            <Button onClick={handleSave} disabled={!selectedFile || isLoading} className="flex-1">
              {isLoading ? "Uploading…" : <><Check className="mr-2 h-4 w-4" /> Save Picture</>}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
