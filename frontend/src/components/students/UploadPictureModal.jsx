"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { studentsService } from "@/services/students.service";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, Camera, Upload, X, Check } from "lucide-react";

// ─── Validation constants ────────────────────────────────────────────────────
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE_MB = 5;

// ─── Helper ──────────────────────────────────────────────────────────────────
function validateFile(file) {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return `Invalid file type. Only JPEG, PNG and WEBP are allowed.`;
  }
  if (file.size > MAX_SIZE_MB * 1024 * 1024) {
    return `File is too large. Maximum size is ${MAX_SIZE_MB} MB.`;
  }
  return null;
}

// ─── Component ───────────────────────────────────────────────────────────────
/**
 * UploadPictureModal
 *
 * Props:
 *  - student      {Object}   The student whose picture will be updated
 *  - onClose      {Function} Called when the modal is dismissed
 *  - onSuccess    {Function} Called with the updated student object after a successful upload
 */
export default function UploadPictureModal({ student, onClose, onSuccess }) {
  // ── State ──────────────────────────────────────────────────────────────────
  const [selectedFile, setSelectedFile] = useState(null);   // File to be uploaded
  const [preview, setPreview]           = useState(null);    // Object URL for preview
  const [isLoading, setIsLoading]       = useState(false);   // Upload in progress
  const [error, setError]               = useState("");      // Validation / server error

  const [cameraOpen, setCameraOpen]     = useState(false);   // Webcam stream active
  const [capturedBlob, setCapturedBlob] = useState(null);    // Blob from canvas snapshot

  // ── Refs ───────────────────────────────────────────────────────────────────
  const fileInputRef  = useRef(null);
  const videoRef      = useRef(null);
  const canvasRef     = useRef(null);
  const streamRef     = useRef(null);   // Keeps the MediaStream so we can stop it

  // ── Cleanup on unmount ─────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      stopCamera();
      if (preview) URL.revokeObjectURL(preview);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── File selection from disk ───────────────────────────────────────────────
  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError("");
    setCapturedBlob(null);
    setSelectedFile(file);
    setPreview(URL.createObjectURL(file));
    stopCamera();
  }

  // ── Webcam ─────────────────────────────────────────────────────────────────
  async function openCamera() {
    setError("");
    setCapturedBlob(null);
    setSelectedFile(null);
    setPreview(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraOpen(true);
    } catch (err) {
      setError("Could not access the camera. Please allow camera permissions and try again.");
    }
  }

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  function capturePhoto() {
    const video  = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    canvas.width  = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0);

    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError("Failed to capture the photo. Please try again.");
          return;
        }
        // Convert Blob → File so we can send it via FormData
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

  // ── Upload ─────────────────────────────────────────────────────────────────
  async function handleSave() {
    if (!selectedFile) {
      setError("Please select an image or capture one with the webcam first.");
      return;
    }

    try {
      setIsLoading(true);
      setError("");
      const updatedStudent = await studentsService.uploadPicture(student.id, selectedFile);
      onSuccess(updatedStudent);   // Notify parent to update the list
      onClose();
    } catch (err) {
      const serverMsg = err.response?.data?.error || err.response?.data?.detail;
      setError(serverMsg || "An error occurred while uploading the image. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  // ── Discard selection ──────────────────────────────────────────────────────
  function clearSelection() {
    setSelectedFile(null);
    setCapturedBlob(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* Modal card */}
      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl p-6 space-y-5">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Profile Picture</h2>
            <p className="text-sm text-gray-500">
              {student.first_name} {student.last_name}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Error banner */}
        {error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* Webcam stream */}
        {cameraOpen && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-black aspect-video flex items-center justify-center">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex gap-2">
              <Button onClick={capturePhoto} className="flex-1">
                <Camera className="mr-2 h-4 w-4" /> Take Photo
              </Button>
              <Button variant="outline" onClick={stopCamera} className="flex-1">
                Cancel Camera
              </Button>
            </div>
          </div>
        )}

        {/* Hidden canvas used for snapshot */}
        <canvas ref={canvasRef} className="hidden" />

        {/* Preview of selected / captured image */}
        {preview && !cameraOpen && (
          <div className="relative">
            <div className="overflow-hidden rounded-xl border border-gray-200 aspect-video flex items-center justify-center bg-gray-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={preview}
                alt="Preview"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <button
              onClick={clearSelection}
              className="absolute top-2 right-2 rounded-full bg-white/80 p-1 text-gray-600 hover:bg-white shadow"
            >
              <X className="h-4 w-4" />
            </button>
            <p className="mt-1 text-center text-xs text-gray-400">
              {capturedBlob ? "Photo captured from webcam" : selectedFile?.name}
            </p>
          </div>
        )}

        {/* Placeholder when nothing is selected */}
        {!preview && !cameraOpen && (
          <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 py-10 text-center">
            <div className="mb-3 rounded-full bg-gray-100 p-4">
              <Upload className="h-6 w-6 text-gray-400" />
            </div>
            <p className="text-sm text-gray-500">No image selected yet</p>
            <p className="text-xs text-gray-400 mt-1">JPEG, PNG or WEBP · max {MAX_SIZE_MB} MB</p>
          </div>
        )}

        {/* Action buttons */}
        {!cameraOpen && (
          <div className="grid grid-cols-2 gap-3">
            {/* Select from disk */}
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={isLoading}
            >
              <Upload className="mr-2 h-4 w-4" />
              Select File
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={handleFileChange}
            />

            {/* Open webcam */}
            <Button
              variant="outline"
              onClick={openCamera}
              disabled={isLoading}
            >
              <Camera className="mr-2 h-4 w-4" />
              Use Camera
            </Button>
          </div>
        )}

        {/* Save / Cancel */}
        {!cameraOpen && (
          <div className="flex gap-3 pt-1">
            <Button
              variant="ghost"
              onClick={onClose}
              disabled={isLoading}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={!selectedFile || isLoading}
              className="flex-1"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4l3-3-3-3v4a8 8 0 100 16v-4l-3 3 3 3v-4a8 8 0 01-8-8z" />
                  </svg>
                  Uploading…
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Check className="h-4 w-4" /> Save Picture
                </span>
              )}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
