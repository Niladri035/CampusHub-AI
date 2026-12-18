import { getStudentWorkspace, saveStudentWorkspace } from '../data/persistence.js';
import { createResource } from '../services/knowledgeBaseService.js';
import { solveWithMultiAgentRag } from '../services/multiAgentRagService.js';
import { extractPdfContent } from '../services/pdfService.js';

export const uploadPdfForDoubtSolver = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please attach a PDF, TXT, or Markdown file to upload.',
      });
    }

    const originalName = req.file.originalname || 'Uploaded Document';
    const isPdf = /\.pdf$/i.test(originalName) || req.file.mimetype === 'application/pdf';
    const isText = /\.(txt|md)$/i.test(originalName) || req.file.mimetype?.startsWith('text/');

    if (!isPdf && !isText) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported file type. Upload a .pdf, .txt, or .md document.',
      });
    }

    let extractedText = '';
    let pageCount = 1;
    let pages = [];

    if (isPdf) {
      const pdf = await extractPdfContent(req.file.buffer);
      extractedText = pdf.text;
      pageCount = pdf.pageCount;
      pages = pdf.pages;
      if (!extractedText) {
        return res.status(422).json({
          success: false,
          message: 'No readable text could be extracted from this PDF (even after OCR). Please upload a clearer or text-based PDF.',
        });
      }
    } else {
      extractedText = req.file.buffer.toString('utf8').trim();
      if (!extractedText) {
        return res.status(422).json({
          success: false,
          message: 'The uploaded text file is empty.',
        });
      }
    }

    const title =
      typeof req.body?.title === 'string' && req.body.title.trim()
        ? req.body.title.trim().slice(0, 100)
        : originalName.replace(/\.(pdf|txt|md)$/i, '').slice(0, 100);
    const subject =
      typeof req.body?.subject === 'string' && req.body.subject.trim()
        ? req.body.subject.trim().slice(0, 60)
        : 'Uploaded PDF';

    const resource = await createResource({
      title,
      subject,
      content: extractedText.slice(0, 350000),
      uploadedBy: req.user?.name || 'CampusHub User',
      type: isPdf ? 'PDF' : 'TEXT',
      pageCount,
      pages,
      userId: req.user?.id || null,
      pdfBuffer: isPdf ? req.file.buffer : null,
      originalFileName: originalName,
    });

    if (req.user) {
      const workspace = await getStudentWorkspace(req.user);
      workspace.recentActivity = workspace.recentActivity || [];
      workspace.recentActivity.unshift({
        id: `activity-${Date.now()}`,
        label: `Uploaded ${isPdf ? 'PDF' : 'notes'}: ${resource.title}`,
        kind: 'resource',
        createdAt: new Date().toISOString(),
      });
      workspace.recentActivity.splice(8);
      await saveStudentWorkspace(req.user.id, workspace);
    }

    return res.status(201).json({
      success: true,
      data: {
        resource,
        chunksIndexed: resource.chunksIndexed,
        vectorStore: resource.vectorStore,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const solveDoubt = async (req, res, next) => {
  const history = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const lastMessage = history.at(-1) || null;
  const question = typeof req.body?.question === 'string'
    ? req.body.question.trim()
    : typeof lastMessage?.content === 'string'
      ? lastMessage.content.trim()
      : '';
  const resourceId = typeof req.body?.resourceId === 'string' && req.body.resourceId.trim()
    ? req.body.resourceId.trim()
    : null;
  const includeWeb = req.body?.includeWeb !== false;

  if (!question || question.length > 1500) {
    return res.status(400).json({
      success: false,
      status: 'fail',
      message: 'Enter a question of 1–1,500 characters.',
    });
  }

  try {
    const result = await solveWithMultiAgentRag({
      question,
      history,
      resourceId,
      includeWeb,
    });

    return res.status(200).json({
      success: true,
      status: 'success',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
};
