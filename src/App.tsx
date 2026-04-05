import { useEffect, useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { createWorker } from 'tesseract.js';
import {
  AlertCircle,
  ArrowLeftRight,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileImage,
  FileText,
  Lock,
  ScanText,
  Search,
  Shield,
  ShieldAlert,
  Signature as SignatureIcon,
  Undo2,
  Upload,
  Wand2,
} from 'lucide-react';

type BoxSource = 'sample' | 'ocr';
type AuditType = 'edit' | 'redact' | 'restore' | 'lock' | 'unlock' | 'analysis';

interface TextBox {
  id: string;
  text: string;
  originalText: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  rotation: number;
  confidence: number;
  signatureScore: number;
  locked: boolean;
  redacted: boolean;
  revision: number;
  source: BoxSource;
}

interface AuditEntry {
  id: string;
  boxId: string | 'document';
  type: AuditType;
  label: string;
  from: string;
  to: string;
  at: string;
}

interface Notice {
  kind: 'success' | 'info' | 'error';
  message: string;
}

type OCRWord = {
  text?: string;
  confidence?: number;
  conf?: number;
  bbox?: {
    x0?: number;
    y0?: number;
    x1?: number;
    y1?: number;
    left?: number;
    top?: number;
    right?: number;
    bottom?: number;
  };
};

const SAMPLE_DOCUMENT_SIZE = { width: 1400, height: 1000 };

const SAMPLE_BOXES: TextBox[] = [
  {
    id: 's1', text: 'TRANSPARENT', originalText: 'TRANSPARENT', x: 8.7, y: 8.3, width: 17.5, height: 6.2, fontSize: 42,
    rotation: -0.4, confidence: 98, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's2', text: 'DOCUMENT', originalText: 'DOCUMENT', x: 27.2, y: 8.3, width: 16.8, height: 6.2, fontSize: 42,
    rotation: 0.2, confidence: 98, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's3', text: 'ANNOTATOR', originalText: 'ANNOTATOR', x: 46.3, y: 8.3, width: 16.6, height: 6.2, fontSize: 42,
    rotation: -0.2, confidence: 98, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's4', text: 'This', originalText: 'This', x: 10.5, y: 24.3, width: 5.2, height: 3.1, fontSize: 18,
    rotation: 0.1, confidence: 95, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's5', text: 'page', originalText: 'page', x: 16.2, y: 24.3, width: 6.1, height: 3.1, fontSize: 18,
    rotation: -0.1, confidence: 95, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's6', text: 'shows', originalText: 'shows', x: 23.0, y: 24.3, width: 7.4, height: 3.1, fontSize: 18,
    rotation: 0.1, confidence: 96, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's7', text: 'editable', originalText: 'editable', x: 31.1, y: 24.3, width: 10.8, height: 3.1, fontSize: 18,
    rotation: 0, confidence: 93, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's8', text: 'OCR-mapped', originalText: 'OCR-mapped', x: 43.0, y: 24.3, width: 13.7, height: 3.1, fontSize: 18,
    rotation: -0.1, confidence: 92, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's9', text: 'words', originalText: 'words', x: 58.3, y: 24.3, width: 7.7, height: 3.1, fontSize: 18,
    rotation: 0.1, confidence: 94, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's10', text: 'with', originalText: 'with', x: 66.8, y: 24.3, width: 5.6, height: 3.1, fontSize: 18,
    rotation: 0, confidence: 94, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's11', text: 'audit', originalText: 'audit', x: 73.2, y: 24.3, width: 6.7, height: 3.1, fontSize: 18,
    rotation: 0.1, confidence: 95, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's12', text: 'tracking', originalText: 'tracking', x: 80.5, y: 24.3, width: 10.9, height: 3.1, fontSize: 18,
    rotation: -0.1, confidence: 93, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's13', text: 'and', originalText: 'and', x: 10.6, y: 33.0, width: 4.8, height: 3.1, fontSize: 18,
    rotation: 0.1, confidence: 96, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's14', text: 'signature', originalText: 'signature', x: 15.8, y: 33.0, width: 11.2, height: 3.1, fontSize: 18,
    rotation: -0.1, confidence: 94, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's15', text: 'review', originalText: 'review', x: 28.2, y: 33.0, width: 8.1, height: 3.1, fontSize: 18,
    rotation: 0.1, confidence: 95, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's16', text: 'controls.', originalText: 'controls.', x: 37.5, y: 33.0, width: 10.6, height: 3.1, fontSize: 18,
    rotation: 0, confidence: 94, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's17', text: 'All', originalText: 'All', x: 10.5, y: 43.8, width: 4.3, height: 3.1, fontSize: 18,
    rotation: -0.1, confidence: 96, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's18', text: 'changes', originalText: 'changes', x: 15.2, y: 43.8, width: 10.1, height: 3.1, fontSize: 18,
    rotation: 0.1, confidence: 94, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's19', text: 'are', originalText: 'are', x: 26.2, y: 43.8, width: 4.4, height: 3.1, fontSize: 18,
    rotation: 0, confidence: 96, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's20', text: 'logged.', originalText: 'logged.', x: 31.1, y: 43.8, width: 8.9, height: 3.1, fontSize: 18,
    rotation: -0.1, confidence: 94, signatureScore: 0, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's21', text: 'Approved', originalText: 'Approved', x: 12.2, y: 81.4, width: 13.3, height: 3.3, fontSize: 18,
    rotation: 0, confidence: 92, signatureScore: 12, locked: false, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's22', text: 'M. Bennett', originalText: 'M. Bennett', x: 48.4, y: 85.4, width: 14.2, height: 4.2, fontSize: 20,
    rotation: -0.4, confidence: 90, signatureScore: 97, locked: true, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's23', text: 'Signature', originalText: 'Signature', x: 65.5, y: 86.0, width: 12.6, height: 3.0, fontSize: 16,
    rotation: 0, confidence: 91, signatureScore: 85, locked: true, redacted: false, revision: 0, source: 'sample',
  },
  {
    id: 's24', text: 'Date', originalText: 'Date', x: 65.4, y: 79.6, width: 5.5, height: 2.8, fontSize: 16,
    rotation: 0, confidence: 91, signatureScore: 8, locked: false, redacted: false, revision: 0, source: 'sample',
  },
];

function uid(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function cleanNodeText(node: string) {
  const temp = document.createElement('div');
  temp.innerHTML = node;
  return (temp.textContent || temp.innerText || '').trim();
}

function createSampleImage() {
  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="1400" height="1000" viewBox="0 0 1400 1000">
    <defs>
      <filter id="paper" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="12" result="noise"/>
        <feColorMatrix in="noise" type="saturate" values="0" result="mono"/>
        <feBlend in="SourceGraphic" in2="mono" mode="multiply"/>
      </filter>
      <linearGradient id="fade" x1="0" x2="1">
        <stop offset="0%" stop-color="#f7f1e4"/>
        <stop offset="100%" stop-color="#f3ead6"/>
      </linearGradient>
    </defs>
    <rect width="1400" height="1000" fill="url(#fade)"/>
    <rect x="56" y="48" width="1288" height="904" rx="20" fill="#f5eddc" opacity="0.96" filter="url(#paper)"/>
    <rect x="110" y="96" width="1180" height="2" fill="#c7b18d" opacity="0.5"/>
    <text x="120" y="160" font-family="Georgia, serif" font-size="74" font-weight="700" fill="#2d2218">TRANSPARENT DOCUMENT ANNOTATOR</text>
    <text x="118" y="250" font-family="Georgia, serif" font-size="30" fill="#3b2d1f">This page demonstrates OCR mapping, editable regions, audit logging, and signature protection.</text>
    <text x="118" y="303" font-family="Georgia, serif" font-size="30" fill="#3b2d1f">Each detected word becomes a transparent layer that can be reviewed and corrected.</text>
    <text x="118" y="356" font-family="Georgia, serif" font-size="30" fill="#3b2d1f">Redactions are visible, edits are tracked, and protected regions stay locked.</text>
    <text x="118" y="454" font-family="Georgia, serif" font-size="30" fill="#3b2d1f">Approved by:</text>
    <path d="M 350 445 C 380 430, 430 470, 460 446 C 500 416, 560 470, 612 444" fill="none" stroke="#2a1c12" stroke-width="4" stroke-linecap="round"/>
    <path d="M 370 448 C 405 466, 444 430, 480 448 C 522 471, 568 425, 610 446" fill="none" stroke="#2a1c12" stroke-width="3" stroke-linecap="round" opacity="0.92"/>
    <text x="660" y="452" font-family="Georgia, serif" font-size="28" fill="#3b2d1f">Date: 12 March 2025</text>
    <text x="118" y="560" font-family="Georgia, serif" font-size="30" fill="#3b2d1f">This sample is intentionally structured to make the workflow immediate.</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function buildSampleSize(width: number, height: number, maxWidth = 980, maxHeight = 720) {
  const scale = Math.min(maxWidth / width, maxHeight / height, 1);
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
}

function getImageSize(src: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
    img.onerror = reject;
    img.src = src;
  });
}

function extractWordsFromHocr(hocr: string, width: number, height: number): TextBox[] {
  const results: TextBox[] = [];
  const regex = /<span[^>]*class=["'][^"']*ocrx_word[^"']*["'][^>]*title=["'][^"']*bbox (\d+) (\d+) (\d+) (\d+); x_wconf (\d+)[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(hocr)) !== null) {
    const x0 = Number(match[1]);
    const y0 = Number(match[2]);
    const x1 = Number(match[3]);
    const y1 = Number(match[4]);
    const conf = Number(match[5]);
    const text = cleanNodeText(match[6]);

    if (!text) continue;

    const boxWidth = Math.max(1, x1 - x0);
    const boxHeight = Math.max(1, y1 - y0);
    const fontSize = clamp(boxHeight * 0.8, 12, 56);
    const yPct = (y0 / height) * 100;
    const widthPct = (boxWidth / width) * 100;
    const heightPct = (boxHeight / height) * 100;
    const signatureScore = inferSignatureScore(text, widthPct, heightPct, yPct, conf);

    results.push({
      id: uid('ocr'),
      text,
      originalText: text,
      x: (x0 / width) * 100,
      y: yPct,
      width: widthPct,
      height: heightPct,
      fontSize,
      rotation: inferRotation(text, yPct, widthPct),
      confidence: conf,
      signatureScore,
      locked: false,
      redacted: false,
      revision: 0,
      source: 'ocr',
    });
  }

  return results;
}

function inferRotation(text: string, yPct: number, widthPct: number) {
  if (/signature|signed|approved/i.test(text)) return -0.45;
  const wobble = ((text.length % 5) - 2) * 0.07;
  const lineFactor = yPct > 70 ? -0.08 : 0.05;
  return clamp(wobble + lineFactor + (widthPct > 20 ? -0.03 : 0.02), -0.9, 0.9);
}

function inferSignatureScore(text: string, widthPct: number, heightPct: number, yPct: number, confidence: number) {
  const token = text.toLowerCase();
  let score = 0;
  if (/signature|signed|approve|initial/i.test(token)) score += 55;
  if (yPct > 68) score += 24;
  if (widthPct > 7 && widthPct > heightPct * 1.8) score += 18;
  if (confidence < 70) score += 10;
  if (token.length > 6 && /[a-z]/i.test(token)) score += 6;
  return clamp(score, 0, 100);
}

function parseHocrWords(hocr: string, width: number, height: number) {
  const boxes = extractWordsFromHocr(hocr, width, height);
  return boxes.sort((a, b) => (a.y - b.y) || (a.x - b.x));
}

export default function App() {
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [sourceSize, setSourceSize] = useState<{ width: number; height: number }>({ width: 1400, height: 1000 });
  const [boxes, setBoxes] = useState<TextBox[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [comparisonMode, setComparisonMode] = useState(false);
  const [readability, setReadability] = useState(76);
  const [signatureSensitivity, setSignatureSensitivity] = useState(72);
  const [tableQuery, setTableQuery] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStatus, setAnalysisStatus] = useState('Idle');
  const [isExporting, setIsExporting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [auditTrail, setAuditTrail] = useState<AuditEntry[]>([]);

  const previewRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Awaited<ReturnType<typeof createWorker>> | null>(null);
  const analysisRunRef = useRef(0);
  const editSnapshotRef = useRef<Record<string, string>>({});

  const signatureBoxes = useMemo(
    () => boxes.filter((box) => box.signatureScore >= signatureSensitivity || box.locked),
    [boxes, signatureSensitivity],
  );

  const totalEdits = auditTrail.filter((entry) => entry.type === 'edit' || entry.type === 'redact' || entry.type === 'restore').length;

  const previewSize = useMemo(() => {
    const width = sourceSize.width || SAMPLE_DOCUMENT_SIZE.width;
    const height = sourceSize.height || SAMPLE_DOCUMENT_SIZE.height;
    const maxWidth = comparisonMode ? 770 : 1020;
    const maxHeight = 720;
    return buildSampleSize(width, height, maxWidth, maxHeight);
  }, [comparisonMode, sourceSize.height, sourceSize.width]);

  const pushNotice = (kind: Notice['kind'], message: string) => {
    setNotice({ kind, message });
    window.setTimeout(() => setNotice((current) => (current?.message === message ? null : current)), 2600);
  };

  const addAudit = (boxId: AuditEntry['boxId'], type: AuditType, label: string, from: string, to: string) => {
    setAuditTrail((prev) => [
      {
        id: uid('audit'),
        boxId,
        type,
        label,
        from,
        to,
        at: new Date().toISOString(),
      },
      ...prev,
    ].slice(0, 60));
  };

  const beginEdit = (box: TextBox) => {
    editSnapshotRef.current[box.id] = box.text;
  };

  const initWorker = async () => {
    if (workerRef.current) return workerRef.current;

    workerRef.current = await createWorker('eng', 1, {
      logger: (message: { status?: string; progress?: number }) => {
        if (message.status) setAnalysisStatus(message.status);
        if (typeof message.progress === 'number') setAnalysisProgress(Math.round(message.progress * 100));
      },
    });

    await workerRef.current.setParameters({
      preserve_interword_spaces: '1',
    });

    return workerRef.current;
  };

  const commitSelection = (boxId: string, nextText: string) => {
    setBoxes((prev) =>
      prev.map((box) => {
        if (box.id !== boxId) return box;
        if (box.locked) return box;
        const cleanNext = nextText.trim();
        const originalText = editSnapshotRef.current[box.id] ?? box.text;
        if (cleanNext === box.text) {
          delete editSnapshotRef.current[box.id];
          return box;
        }
        addAudit(box.id, 'edit', `Edited ${box.originalText}`, originalText, cleanNext);
        delete editSnapshotRef.current[box.id];
        return {
          ...box,
          text: cleanNext,
          revision: box.revision + 1,
        };
      }),
    );
  };

  const patchText = (boxId: string, nextText: string) => {
    setBoxes((prev) =>
      prev.map((box) => {
        if (box.id !== boxId) return box;
        if (box.locked) return box;
        return {
          ...box,
          text: nextText,
        };
      }),
    );
  };

  const toggleRedaction = (boxId: string) => {
    setBoxes((prev) =>
      prev.map((box) => {
        if (box.id !== boxId) return box;
        const nextRedacted = !box.redacted;
        addAudit(box.id, nextRedacted ? 'redact' : 'restore', `Redaction ${nextRedacted ? 'applied' : 'removed'}`, box.redacted ? '████' : box.text, nextRedacted ? '████' : box.text);
        return {
          ...box,
          redacted: nextRedacted,
        };
      }),
    );
  };

  const resetMarks = () => {
    setBoxes((prev) =>
      prev.map((box) => ({
        ...box,
        redacted: false,
        locked: box.signatureScore >= signatureSensitivity,
      })),
    );
    addAudit('document', 'restore', 'All redactions reset', 'mixed marks', 'clean review state');
  };

  const toggleLock = (boxId: string) => {
    setBoxes((prev) =>
      prev.map((box) => {
        if (box.id !== boxId) return box;
        const nextLocked = !box.locked;
        addAudit(box.id, nextLocked ? 'lock' : 'unlock', `Signature ${nextLocked ? 'locked' : 'unlocked'}`, box.locked ? 'locked' : 'unlocked', nextLocked ? 'locked' : 'unlocked');
        return {
          ...box,
          locked: nextLocked,
        };
      }),
    );
  };

  const normalizeBoxes = (items: TextBox[]) => {
    if (items.length === 0) return items;
    return items
      .filter((box) => box.text.length > 0 && box.width > 0.2 && box.height > 0.15)
      .map((box) => ({
        ...box,
        locked: box.signatureScore >= signatureSensitivity ? true : box.locked,
      }))
      .sort((a, b) => (a.y - b.y) || (a.x - b.x));
  };

  const analyzeImage = async (src: string, source: BoxSource, displayName: string) => {
    const jobId = ++analysisRunRef.current;
    setIsAnalyzing(true);
    setAnalysisProgress(2);
    setAnalysisStatus('Loading image');
    setSelectedId(null);

    try {
      const size = await getImageSize(src);
      if (jobId !== analysisRunRef.current) return;
      setSourceSize(size);

      if (source === 'sample') {
        setImageSrc(src);
        const sample = SAMPLE_BOXES.map((box) => ({
          ...box,
          locked: box.signatureScore >= signatureSensitivity ? true : box.locked,
        }));
        setBoxes(sample);
        addAudit('document', 'analysis', 'Sample document loaded', 'sample', displayName);
        pushNotice('success', 'Sample document analyzed and ready for review');
        return;
      }

      const worker = await initWorker();
      if (jobId !== analysisRunRef.current) return;
      setAnalysisStatus('Running OCR');

      const result = (await worker.recognize(src, {}, { hocr: true, blocks: true })) as {
        data: {
          hocr?: string;
          words?: OCRWord[];
        };
      };
      if (jobId !== analysisRunRef.current) return;

      const hocrBoxes = parseHocrWords(result.data.hocr || '', size.width, size.height);
      const words = Array.isArray(result.data.words) && result.data.words.length > 0
        ? result.data.words
        : hocrBoxes.map((box) => ({
            text: box.text,
            bbox: {
              x0: (box.x / 100) * size.width,
              y0: (box.y / 100) * size.height,
              x1: ((box.x + box.width) / 100) * size.width,
              y1: ((box.y + box.height) / 100) * size.height,
            },
            confidence: box.confidence,
          }));

      const mapped = words
        .map((word: OCRWord, index: number) => {
          const x0 = word.bbox?.x0 ?? word.bbox?.left ?? 0;
          const y0 = word.bbox?.y0 ?? word.bbox?.top ?? 0;
          const x1 = word.bbox?.x1 ?? word.bbox?.right ?? x0 + 10;
          const y1 = word.bbox?.y1 ?? word.bbox?.bottom ?? y0 + 10;
          const w = Math.max(1, x1 - x0);
          const h = Math.max(1, y1 - y0);
          const text = String(word.text ?? '').trim();

          if (!text) return null;

          const boxWidth = (w / size.width) * 100;
          const boxHeight = (h / size.height) * 100;
          const yPct = (y0 / size.height) * 100;
          const signatureScore = inferSignatureScore(text, boxWidth, boxHeight, yPct, Number(word.confidence ?? word.conf ?? 0));

          return {
            id: uid(`ocr-${index}`),
            text,
            originalText: text,
            x: (x0 / size.width) * 100,
            y: yPct,
            width: boxWidth,
            height: boxHeight,
            fontSize: clamp(h * 0.8, 12, 54),
            rotation: inferRotation(text, yPct, boxWidth),
            confidence: Number(word.confidence ?? word.conf ?? 0),
            signatureScore,
            locked: signatureScore >= signatureSensitivity,
            redacted: false,
            revision: 0,
            source: 'ocr' as const,
          } satisfies TextBox;
        })
        .filter(Boolean) as TextBox[];

      const normalized = normalizeBoxes(mapped);
      setImageSrc(src);
      setBoxes(normalized);
      addAudit('document', 'analysis', 'Uploaded document analyzed', displayName, `${normalized.length} regions detected`);

      if (normalized.length === 0) {
        pushNotice('error', 'OCR did not find usable text regions. Try a clearer scan or photo.');
      } else {
        pushNotice('success', `Analysis complete: ${normalized.length} editable regions detected`);
      }
    } catch (error) {
      console.error(error);
      pushNotice('error', 'Analysis failed. The image still loaded, but OCR extraction did not complete.');
      setImageSrc(src);
      setBoxes([]);
    } finally {
      if (jobId === analysisRunRef.current) {
        setIsAnalyzing(false);
        setAnalysisStatus('Idle');
        setAnalysisProgress(100);
        window.setTimeout(() => setAnalysisProgress(0), 300);
      }
    }
  };

  const loadSample = () => {
    const sampleImage = createSampleImage();
    analyzeImage(sampleImage, 'sample', 'Transparent Document Annotator sample');
  };

  const handleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result ?? '');
      analyzeImage(src, 'ocr', file.name);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleExport = async () => {
    if (!previewRef.current || !imageSrc) return;
    setIsExporting(true);

    try {
      const canvas = await html2canvas(previewRef.current, {
        backgroundColor: '#0f172a',
        scale: 2,
        useCORS: true,
      });
      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = canvas.width;
      exportCanvas.height = canvas.height + 88;
      const ctx = exportCanvas.getContext('2d');

      if (!ctx) throw new Error('Canvas context unavailable');

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
      ctx.drawImage(canvas, 0, 0);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.96)';
      ctx.fillRect(0, exportCanvas.height - 88, exportCanvas.width, 88);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 26px Inter, system-ui, sans-serif';
      ctx.fillText('Edited via ASDE Review Tool', 24, exportCanvas.height - 48);
      ctx.font = '18px Inter, system-ui, sans-serif';
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(
        `${new Date().toLocaleString()}  |  Total edits: ${totalEdits}  |  Signature regions: ${signatureBoxes.length}`,
        24,
        exportCanvas.height - 20,
      );

      const link = document.createElement('a');
      link.download = 'ASDE-review-export.png';
      link.href = exportCanvas.toDataURL('image/png');
      link.click();
      pushNotice('success', 'Export generated with audit footer');
    } catch (error) {
      console.error(error);
      pushNotice('error', 'Export failed. Please try again.');
    } finally {
      setIsExporting(false);
    }
  };

  useEffect(() => {
    if (!imageSrc) {
      setBoxes([]);
      setSelectedId(null);
    }
  }, [imageSrc]);

  const filteredBoxes = useMemo(() => {
    const query = tableQuery.trim().toLowerCase();
    if (!query) return boxes;
    return boxes.filter((box) => {
      return (
        box.id.toLowerCase().includes(query) ||
        box.text.toLowerCase().includes(query) ||
        box.originalText.toLowerCase().includes(query) ||
        String(Math.round(box.confidence)).includes(query)
      );
    });
  }, [boxes, tableQuery]);

  const baseFilter = `contrast(${1 + (readability - 50) / 200}) brightness(${1 + (readability - 50) / 500}) saturate(${1 + (readability - 50) / 350})`;
  const grainOpacity = clamp((100 - readability) / 130 + 0.08, 0.06, 0.3);

  const renderDocument = (includeBoxes: boolean) => (
    <div
      className="relative overflow-hidden rounded-[28px] border border-slate-200/60 bg-[#f8f1e3] shadow-[0_40px_120px_rgba(15,23,42,0.35)]"
      style={{ width: previewSize.width, height: previewSize.height }}
      ref={includeBoxes ? previewRef : undefined}
    >
      {imageSrc ? (
        <>
          <img
            src={imageSrc}
            alt="document preview"
            className="absolute inset-0 h-full w-full select-none object-fill"
            style={{ filter: baseFilter }}
            draggable={false}
          />

          <div
            className="absolute inset-0 pointer-events-none mix-blend-multiply"
            style={{
              opacity: grainOpacity,
              backgroundImage:
                "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='0.45'/%3E%3C/svg%3E\")",
              backgroundSize: '160px 160px',
            }}
          />

          {includeBoxes && boxes.map((box) => {
            const isSignature = box.signatureScore >= signatureSensitivity || box.locked;
            const isSelected = selectedId === box.id;

            return (
              <button
                key={box.id}
                type="button"
                className={`absolute transition-all duration-150 ${isSelected ? 'z-30' : 'z-20'}`}
                style={{
                  left: `${box.x}%`,
                  top: `${box.y}%`,
                  width: `${box.width}%`,
                  height: `${box.height}%`,
                  transform: `rotate(${box.rotation}deg)`,
                  transformOrigin: 'center center',
                }}
                onClick={() => setSelectedId(box.id)}
                title={box.redacted ? 'Redacted region' : 'Detected OCR region'}
              >
                <div
                  className={`flex h-full w-full items-center justify-center rounded-xl px-2 py-1 leading-none outline-none ${
                    box.redacted ? 'text-slate-100' : isSignature ? 'text-sky-950' : 'text-slate-950'
                  } ${box.locked ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                  style={{
                    fontSize: `${box.fontSize}px`,
                    backgroundColor: box.redacted
                      ? 'rgba(15, 23, 42, 0.92)'
                      : isSignature
                        ? 'rgba(59, 130, 246, 0.15)'
                        : box.revision > 0
                          ? 'rgba(16, 185, 129, 0.14)'
                          : 'rgba(255, 255, 255, 0.12)',
                    border: `1px solid ${isSignature ? 'rgba(59, 130, 246, 0.78)' : box.revision > 0 ? 'rgba(16, 185, 129, 0.58)' : 'rgba(37, 99, 235, 0.58)'}`,
                    boxShadow: isSelected
                      ? '0 0 0 2px rgba(59, 130, 246, 0.38), 0 16px 28px rgba(15, 23, 42, 0.14)'
                      : '0 0 0 1px rgba(255, 255, 255, 0.18)',
                    textShadow: '0 0 0.5px rgba(15,23,42,0.35)',
                  }}
                >
                  <span className="truncate">{box.redacted ? '████████' : box.text}</span>
                </div>

                <div
                  className={`absolute -top-5 left-0 rounded-full px-2 py-0.5 text-[9px] font-mono uppercase tracking-[0.2em] ${
                    isSignature ? 'bg-sky-500/15 text-sky-700' : box.revision > 0 ? 'bg-emerald-500/15 text-emerald-700' : 'bg-slate-900/75 text-slate-200'
                  }`}
                >
                  {isSignature ? 'signature' : box.revision > 0 ? 'edited' : `${Math.round(box.confidence)}%`}
                </div>

                {box.locked && (
                  <div className="absolute -bottom-5 left-0 flex items-center gap-1 rounded-full bg-sky-600/90 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-white">
                    <Lock className="h-3 w-3" /> Locked
                  </div>
                )}
              </button>
            );
          })}

          {includeBoxes && (
            <div className="pointer-events-none absolute inset-0">
              {signatureBoxes.map((box) => (
                <div
                  key={`sig-${box.id}`}
                  className="absolute rounded-xl border border-sky-400/55 bg-sky-400/10"
                  style={{
                    left: `${box.x}%`,
                    top: `${box.y}%`,
                    width: `${box.width}%`,
                    height: `${box.height}%`,
                    transform: `rotate(${box.rotation}deg)`,
                    transformOrigin: 'center center',
                  }}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="flex h-full items-center justify-center bg-[#f8f1e3] text-center text-slate-500">
          <div>
            <FileText className="mx-auto mb-4 h-16 w-16 text-slate-400" />
            <div className="text-3xl font-semibold tracking-[0.28em] text-slate-600">ASDE</div>
            <div className="mt-2 text-sm uppercase tracking-[0.28em] text-slate-400">Load a sample or upload a scan to start</div>
          </div>
        </div>
      )}

      {comparisonMode && imageSrc && (
        <div className="absolute left-4 top-4 rounded-full bg-slate-950/75 px-3 py-1 text-[11px] uppercase tracking-[0.28em] text-slate-200 backdrop-blur">
          Original view on the left, editable review on the right
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <aside className="flex w-[320px] flex-col border-r border-white/8 bg-slate-900/90 backdrop-blur">
        <div className="border-b border-white/8 p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-500 text-lg font-black text-slate-950 shadow-lg shadow-sky-900/40">
              AS
            </div>
            <div>
              <div className="text-2xl font-semibold tracking-[0.12em]">ASDE</div>
              <div className="text-xs uppercase tracking-[0.28em] text-slate-400">Transparent Document Annotator</div>
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-slate-300">
            Load a sample or upload a scan, let OCR map every word, then edit, redact, or protect signature regions with a clear audit trail.
          </p>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-5">
          <section className="space-y-3 rounded-3xl border border-white/8 bg-white/3 p-4">
            <div className="text-xs uppercase tracking-[0.3em] text-slate-400">Ingest</div>
            <button
              onClick={loadSample}
              disabled={isAnalyzing}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 font-semibold text-slate-950 transition hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <FileImage className="h-4 w-4" /> Load sample
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/10 px-4 py-3 font-semibold text-slate-100 transition hover:bg-white/5"
            >
              <Upload className="h-4 w-4" /> Upload scan
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />

            <div className="space-y-2 rounded-2xl bg-slate-950/70 p-3 text-xs text-slate-400">
              <div className="flex items-center justify-between">
                <span>OCR status</span>
                <span>{analysisProgress > 0 ? `${analysisProgress}%` : analysisStatus}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400 transition-all"
                  style={{ width: `${analysisProgress}%` }}
                />
              </div>
              <div className="text-[11px] leading-5 text-slate-500">
                The document stays visible while OCR builds a transparent word map on top of it.
              </div>
            </div>
          </section>

          <section className="space-y-3 rounded-3xl border border-white/8 bg-white/3 p-4">
            <div className="text-xs uppercase tracking-[0.3em] text-slate-400">Review Tools</div>
            <label className="block">
              <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
                <span>Readability</span>
                <span>{readability}</span>
              </div>
              <input
                type="range"
                min="45"
                max="100"
                value={readability}
                onChange={(e) => setReadability(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </label>

            <label className="block">
              <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
                <span>Signature sensitivity</span>
                <span>{signatureSensitivity}</span>
              </div>
              <input
                type="range"
                min="45"
                max="95"
                value={signatureSensitivity}
                onChange={(e) => setSignatureSensitivity(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </label>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => setComparisonMode((current) => !current)}
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 px-3 py-2.5 text-sm transition hover:bg-white/5"
              >
                {comparisonMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                Compare
              </button>
              <button
                onClick={resetMarks}
                className="flex items-center justify-center gap-2 rounded-2xl border border-white/10 px-3 py-2.5 text-sm transition hover:bg-white/5"
              >
                <Undo2 className="h-4 w-4" /> Reset marks
              </button>
            </div>
          </section>

          <section className="space-y-3 rounded-3xl border border-white/8 bg-white/3 p-4">
            <div className="flex items-center justify-between text-xs uppercase tracking-[0.3em] text-slate-400">
              <span>Session</span>
              <span>{boxes.length} regions</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs text-slate-300">
              <div className="rounded-2xl bg-slate-950/70 p-3">
                <div className="text-slate-500">Edits</div>
                <div className="mt-1 text-lg font-semibold text-white">{totalEdits}</div>
              </div>
              <div className="rounded-2xl bg-slate-950/70 p-3">
                <div className="text-slate-500">Signatures</div>
                <div className="mt-1 text-lg font-semibold text-white">{signatureBoxes.length}</div>
              </div>
            </div>
            <div className="text-[11px] leading-5 text-slate-500">
              Right-click any word to redact it. Select a region to edit the text, lock or unlock a signature, or remove a redaction.
            </div>
          </section>
        </div>

        <div className="border-t border-white/8 p-5">
          <button
            onClick={handleExport}
            disabled={!imageSrc || isExporting}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-4 py-3 font-semibold text-slate-950 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Download className="h-4 w-4" /> {isExporting ? 'Exporting...' : 'Export annotated image'}
          </button>
          <div className="mt-3 text-center text-[11px] text-slate-500">Export includes an audit footer with timestamp and edit count.</div>
        </div>
      </aside>

      <main className="flex min-h-screen flex-1 flex-col bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950">
        <header className="flex h-16 items-center justify-between border-b border-white/8 px-6 lg:px-8">
          <div>
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-slate-400">
              <ScanText className="h-4 w-4" /> Deep scan review
            </div>
            <div className="mt-1 text-sm text-slate-300">OCR-driven review with a synchronized document view and data table.</div>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <div className={`rounded-full px-3 py-1 ${imageSrc ? 'bg-emerald-500/10 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
              {imageSrc ? 'Document loaded' : 'Waiting for input'}
            </div>
            <div className="rounded-full bg-slate-800 px-3 py-1 text-slate-300">{signatureBoxes.length} signature regions</div>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-5 lg:p-8">
          <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-5">
            <div className="flex items-start justify-between gap-4 rounded-3xl border border-white/8 bg-white/4 px-5 py-4 text-sm text-slate-300">
              <div className="flex items-center gap-3">
                {imageSrc ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : <AlertCircle className="h-5 w-5 text-amber-400" />}
                <div>
                  <div className="font-medium text-white">{imageSrc ? 'Analysis complete' : 'No document selected yet'}</div>
                  <div className="text-slate-400">
                    {imageSrc
                      ? 'Edit rows in Tab A and inspect the linked highlights in Tab B.'
                      : 'Start with a sample document or upload a scan to generate the transparent text map.'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Wand2 className="h-4 w-4" /> audit-enabled
              </div>
            </div>

            <div className="grid gap-5 xl:grid-cols-[1fr_520px]">
              <div className="space-y-4">
                {comparisonMode && imageSrc ? (
                  <div className="grid gap-4 2xl:grid-cols-2">
                    <div>
                      <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-slate-500">
                        <FileImage className="h-4 w-4" /> Original
                      </div>
                      <div className="overflow-auto rounded-[28px] border border-white/8 bg-slate-900/55 p-3">{renderDocument(false)}</div>
                    </div>
                    <div>
                      <div className="mb-2 flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-slate-500">
                        <ArrowLeftRight className="h-4 w-4" /> Annotated
                      </div>
                      <div className="overflow-auto rounded-[28px] border border-white/8 bg-slate-900/55 p-3">{renderDocument(true)}</div>
                    </div>
                  </div>
                ) : (
                  <div className="overflow-auto rounded-[28px] border border-white/8 bg-slate-900/55 p-3">{renderDocument(true)}</div>
                )}

                <div className="rounded-3xl border border-white/8 bg-white/4 p-4">
                  <div className="mb-3 flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-slate-400">
                    <Shield className="h-4 w-4" /> Audit log
                  </div>
                  {auditTrail.length === 0 ? (
                    <div className="text-sm text-slate-400">No changes have been made in this session yet.</div>
                  ) : (
                    <div className="space-y-2">
                      {auditTrail.slice(0, 6).map((entry) => (
                        <div key={entry.id} className="rounded-2xl border border-white/8 bg-slate-950/65 p-3 text-sm text-slate-300">
                          <div className="flex items-center justify-between gap-3">
                            <div className="font-medium text-white">{entry.label}</div>
                            <div className="text-[11px] text-slate-500">{new Date(entry.at).toLocaleTimeString()}</div>
                          </div>
                          <div className="mt-1 text-xs text-slate-400">{entry.from} → {entry.to}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <aside className="space-y-4 rounded-[28px] border border-white/8 bg-white/4 p-5">
                <div className="flex items-center justify-between text-xs uppercase tracking-[0.3em] text-slate-400">
                  <span>Tab A - Data View</span>
                  <Search className="h-4 w-4" />
                </div>

                <div className="rounded-3xl border border-white/8 bg-slate-950/65 p-4">
                  <div className="grid grid-cols-3 gap-3 text-xs text-slate-400">
                    <div>
                      <div className="text-slate-500">Blocks</div>
                      <div className="mt-1 text-xl font-semibold text-white">{boxes.length}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Locked signatures</div>
                      <div className="mt-1 text-xl font-semibold text-white">{signatureBoxes.length}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">Edits</div>
                      <div className="mt-1 text-xl font-semibold text-white">{totalEdits}</div>
                    </div>
                  </div>

                  <label className="mt-4 block text-xs uppercase tracking-[0.25em] text-slate-500">Filter rows</label>
                  <input
                    value={tableQuery}
                    onChange={(e) => setTableQuery(e.target.value)}
                    placeholder="Search word, id, or confidence"
                    className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/80 px-3 py-2.5 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-sky-400"
                  />

                  <div className="mt-4 flex items-center justify-between rounded-2xl bg-slate-950/70 px-3 py-2 text-[11px] uppercase tracking-[0.24em] text-slate-500">
                    <span>Original</span>
                    <span>Current input</span>
                  </div>

                  <div className="mt-3 max-h-[540px] overflow-auto pr-1">
                    <div className="space-y-2">
                      {filteredBoxes.map((box, index) => {
                        const isSignature = box.signatureScore >= signatureSensitivity || box.locked;
                        const isSelected = selectedId === box.id;
                        return (
                          <div
                            key={box.id}
                            className={`rounded-2xl border px-3 py-3 transition ${isSelected ? 'border-sky-400/70 bg-sky-500/10' : 'border-white/8 bg-white/3 hover:bg-white/5'}`}
                            onClick={() => setSelectedId(box.id)}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <div className="text-[11px] uppercase tracking-[0.22em] text-slate-500">
                                  Word ID #{index + 1} {isSignature ? 'Signature Region' : 'Text Region'}
                                </div>
                                <div className="mt-1 text-sm font-medium text-white">{box.originalText}</div>
                              </div>
                              <div className={`rounded-full px-2 py-1 text-[10px] uppercase tracking-[0.22em] ${isSignature ? 'bg-sky-500/15 text-sky-300' : box.revision > 0 ? 'bg-emerald-500/15 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                                {isSignature ? 'Protected' : box.revision > 0 ? 'Edited' : 'Ready'}
                              </div>
                            </div>

                            <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
                              <input
                                value={box.redacted ? '████████' : box.text}
                                disabled={box.locked || box.redacted}
                                onFocus={() => beginEdit(box)}
                                onChange={(e) => patchText(box.id, e.target.value)}
                                onBlur={(e) => commitSelection(box.id, e.target.value)}
                                className="min-w-0 rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
                              />
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    toggleLock(box.id);
                                  }}
                                  className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-200 transition hover:bg-white/5 disabled:opacity-50"
                                  disabled={!isSignature && !box.locked}
                                >
                                  {box.locked ? 'Unlock' : 'Lock'}
                                </button>
                                <button
                                  onClick={(event) => {
                                    event.stopPropagation();
                                    toggleRedaction(box.id);
                                  }}
                                  className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-200 transition hover:bg-white/5"
                                >
                                  {box.redacted ? 'Restore' : 'Redact'}
                                </button>
                              </div>
                            </div>

                            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                              <span>{Math.round(box.confidence)}% confidence</span>
                              <span>{Math.round(box.signatureScore)} signature score</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="rounded-3xl border border-white/8 bg-slate-950/65 p-4">
                  <div className="mb-3 flex items-center gap-2 text-xs uppercase tracking-[0.28em] text-slate-500">
                    <SignatureIcon className="h-4 w-4" /> Signature protection
                  </div>
                  {signatureBoxes.length === 0 ? (
                    <div className="text-sm text-slate-400">No signature region is currently flagged.</div>
                  ) : (
                    <div className="space-y-2">
                      {signatureBoxes.slice(0, 4).map((box) => (
                        <button
                          key={box.id}
                          onClick={() => setSelectedId(box.id)}
                          className={`w-full rounded-2xl border px-3 py-3 text-left transition ${selectedId === box.id ? 'border-sky-400/60 bg-sky-500/10' : 'border-white/8 bg-white/3 hover:bg-white/5'}`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="text-sm font-medium text-white">{box.text}</div>
                            <div className="text-[11px] text-slate-400">{Math.round(box.signatureScore)}</div>
                          </div>
                          <div className="mt-1 text-xs text-slate-500">{box.locked ? 'Locked for protection' : 'Flagged for review'}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-3xl border border-white/8 bg-slate-950/65 p-4 text-xs leading-5 text-slate-400">
                  <div className="mb-2 flex items-center gap-2 uppercase tracking-[0.28em] text-slate-500">
                    <ShieldAlert className="h-4 w-4" /> Notes
                  </div>
                  The data table and document view are synchronized, so editing a row updates the matching word region immediately.
                </div>
              </aside>
            </div>
          </div>
        </div>
      </main>

      {notice && (
        <div
          className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl border px-4 py-3 text-sm shadow-2xl ${
            notice.kind === 'success'
              ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-100'
              : notice.kind === 'error'
                ? 'border-rose-400/30 bg-rose-500/15 text-rose-100'
                : 'border-sky-400/30 bg-sky-500/15 text-sky-100'
          }`}
        >
          {notice.message}
        </div>
      )}
    </div>
  );
}