import SimulationTask from '../models/SimulationTask';
import Alert from '../models/Alert';
import PDFDocument from 'pdfkit';
import { createObjectCsvWriter } from 'csv-writer';
import fs from 'fs';
import path from 'path';
import dayjs from 'dayjs';

export class ReportService {
  static async generateSimulationReport(taskId: string): Promise<Buffer> {
    const task = await SimulationTask.findById(taskId);
    if (!task) {
      throw new Error('任务不存在');
    }

    const alerts = await Alert.find({ taskId }).sort({ createdAt: 1 });

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 50
      });

      const buffers: Buffer[] = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      this.addReportHeader(doc, task);
      this.addTaskOverview(doc, task);
      this.addSimulationResults(doc, task);
      this.addAlertHistory(doc, alerts);
      this.addApprovalStatus(doc, task);
      this.addReportFooter(doc);

      doc.end();
    });
  }

  private static addReportHeader(doc: PDFKit.PDFDocument, task: any): void {
    doc
      .fontSize(20)
      .font('Helvetica-Bold')
      .text('太阳活动模拟与预警报告', { align: 'center' })
      .moveDown();

    doc
      .fontSize(10)
      .font('Helvetica')
      .text(`报告编号: ${task.taskNo}-${Date.now()}`, { align: 'right' })
      .text(`生成时间: ${dayjs().format('YYYY-MM-DD HH:mm:ss')}`, { align: 'right' })
      .moveDown();

    doc
      .moveTo(50, 120)
      .lineTo(550, 120)
      .stroke()
      .moveDown(2);
  }

  private static addTaskOverview(doc: PDFKit.PDFDocument, task: any): void {
    doc
      .fontSize(16)
      .font('Helvetica-Bold')
      .text('一、任务概览')
      .moveDown();

    const overviewData = [
      ['任务编号', task.taskNo],
      ['任务名称', task.taskName],
      ['课题组', task.researchGroup],
      ['活动区编号', task.activeRegionId],
      ['观测日期', dayjs(task.observationDate).format('YYYY-MM-DD')],
      ['当前状态', this.getStatusText(task.status)],
      ['创建人', task.createdBy?.username || 'N/A'],
      ['创建时间', dayjs(task.createdAt).format('YYYY-MM-DD HH:mm:ss')]
    ];

    doc.fontSize(11).font('Helvetica');
    overviewData.forEach(([label, value]) => {
      doc
        .fillColor('#666666')
        .text(`${label}:`, 50, doc.y, { continued: true })
        .fillColor('#000000')
        .text(` ${value}`)
        .moveDown(0.3);
    });

    doc.moveDown(1);
  }

  private static addSimulationResults(doc: PDFKit.PDFDocument, task: any): void {
    doc
      .fontSize(16)
      .font('Helvetica-Bold')
      .text('二、模拟结果')
      .moveDown();

    doc
      .fontSize(12)
      .font('Helvetica-Bold')
      .text('2.1 关键参数')
      .moveDown(0.5);

    const params = [
      ['自由能 (erg)', task.freeEnergy?.toExponential(4) || 'N/A'],
      ['CME触发概率', task.cmeProbability ? `${(task.cmeProbability * 100).toFixed(1)}%` : 'N/A'],
      ['不稳定性指数', task.instabilityIndex?.toFixed(4) || 'N/A'],
      ['耀斑强度指数', task.flareIntensity?.toExponential(4) || 'N/A'],
      ['完成迭代', `${task.currentIteration || 0}/${task.totalIterations || 100}`]
    ];

    doc.fontSize(11).font('Helvetica');
    params.forEach(([label, value]) => {
      doc
        .fillColor('#666666')
        .text(`${label}:`, 50, doc.y, { continued: true })
        .fillColor('#000000')
        .text(` ${value}`)
        .moveDown(0.3);
    });

    doc.moveDown(1);

    if (task.simulationResult) {
      doc
        .fontSize(12)
        .font('Helvetica-Bold')
        .text('2.2 耀斑强度曲线')
        .moveDown(0.5);

      doc.fontSize(10).font('Helvetica').text('注：详细曲线数据见附件。');
      doc.moveDown(0.5);

      doc
        .fontSize(12)
        .font('Helvetica-Bold')
        .text('2.3 地磁指数预测')
        .moveDown(0.5);

      const kpData = task.simulationResult.geomagneticIndices?.kpPrediction || [];
      const dstData = task.simulationResult.geomagneticIndices?.dstPrediction || [];

      if (kpData.length > 0) {
        const maxKp = Math.max(...kpData);
        const minDst = Math.min(...dstData);
        doc.fontSize(11).font('Helvetica');
        doc.text(`预测最大Kp指数: ${maxKp.toFixed(1)}`);
        doc.text(`预测最小Dst指数: ${minDst.toFixed(0)} nT`);
      }

      doc.moveDown(0.5);
      doc
        .fontSize(12)
        .font('Helvetica-Bold')
        .text('2.4 CME三维传播分析')
        .moveDown(0.5);

      const cmeData = task.simulationResult.cme3dData;
      if (cmeData) {
        doc.fontSize(11).font('Helvetica');
        doc.text(`预计到达时间: ${cmeData.estimatedArrivalHours?.toFixed(1) || 'N/A'} 小时后`);
        doc.text(`传播方向: X=${cmeData.propagationDirection?.x?.toFixed(3) || 'N/A'}, Y=${cmeData.propagationDirection?.y?.toFixed(3) || 'N/A'}, Z=${cmeData.propagationDirection?.z?.toFixed(3) || 'N/A'}`);
      }
    }

    doc.moveDown(1);
  }

  private static addAlertHistory(doc: PDFKit.PDFDocument, alerts: any[]): void {
    doc
      .fontSize(16)
      .font('Helvetica-Bold')
      .text('三、预警历史')
      .moveDown();

    if (alerts.length === 0) {
      doc.fontSize(11).font('Helvetica').text('本任务无预警记录。');
    } else {
      alerts.forEach((alert, index) => {
        doc
          .fontSize(12)
          .font('Helvetica-Bold')
          .text(`预警 ${index + 1}: ${this.getAlertLevelText(alert.alertLevel)} - ${this.getAlertTypeText(alert.alertType)}`)
          .moveDown(0.3);

        doc.fontSize(10).font('Helvetica');
        doc.text(`触发时间: ${dayjs(alert.createdAt).format('YYYY-MM-DD HH:mm:ss')}`);
        doc.text(`阈值: ${alert.threshold}, 当前值: ${alert.currentValue}`);
        doc.text(`状态: ${this.getAlertStatusText(alert.status)}`);
        if (alert.reviewerName) {
          doc.text(`复核人: ${alert.reviewerName}`);
        }
        doc.moveDown(0.5);
      });
    }

    doc.moveDown(1);
  }

  private static addApprovalStatus(doc: PDFKit.PDFDocument, task: any): void {
    doc
      .fontSize(16)
      .font('Helvetica-Bold')
      .text('四、审批状态')
      .moveDown();

    const approvals = task.approvals || [];
    
    if (approvals.length === 0) {
      doc.fontSize(11).font('Helvetica').text('暂无审批记录。');
    } else {
      approvals.forEach((approval: any) => {
        doc
          .fontSize(12)
          .font('Helvetica-Bold')
          .text(`${approval.level === 'EXPERT' ? '第一级：太阳物理专家验证' : '第二级：空间天气中心确认'}`)
          .moveDown(0.3);

        doc.fontSize(11).font('Helvetica');
        doc.text(`状态: ${this.getApprovalStatusText(approval.status)}`);
        if (approval.approverName) {
          doc.text(`审批人: ${approval.approverName}`);
        }
        if (approval.approvedAt) {
          doc.text(`审批时间: ${dayjs(approval.approvedAt).format('YYYY-MM-DD HH:mm:ss')}`);
        }
        if (approval.comments) {
          doc.text(`审批意见: ${approval.comments}`);
        }
        doc.moveDown(0.5);
      });
    }

    doc.moveDown(1);
  }

  private static addReportFooter(doc: PDFKit.PDFDocument): void {
    doc
      .moveTo(50, doc.y + 20)
      .lineTo(550, doc.y + 20)
      .stroke();

    doc
      .fontSize(8)
      .fillColor('#999999')
      .text('本报告由太阳活动与空间天气实时模拟与预警平台自动生成', 50, doc.y + 30, { align: 'center' })
      .text('报告数据仅供参考，具体决策请结合实际观测', { align: 'center' });
  }

  private static getStatusText(status: string): string {
    const statusMap: Record<string, string> = {
      PENDING_SUBMIT: '待提交',
      DATA_VALIDATION: '数据校验',
      MODEL_INIT: '模型初始化',
      ITERATING: '迭代计算',
      ANALYSIS_DONE: '分析完成',
      ERROR_ROLLBACK: '异常回退',
      PAUSED: '已暂停'
    };
    return statusMap[status] || status;
  }

  private static getAlertLevelText(level: string): string {
    const levelMap: Record<string, string> = {
      LEVEL1: '一级预警',
      LEVEL2: '二级预警',
      LEVEL3: '三级预警'
    };
    return levelMap[level] || level;
  }

  private static getAlertTypeText(type: string): string {
    const typeMap: Record<string, string> = {
      FREE_ENERGY: '自由能超限',
      INSTABILITY: '不稳定性预警',
      CME_PROBABILITY: 'CME高概率'
    };
    return typeMap[type] || type;
  }

  private static getAlertStatusText(status: string): string {
    const statusMap: Record<string, string> = {
      PENDING: '待复核',
      REVIEWED: '已复核',
      APPROVED: '已批准',
      REJECTED: '已驳回'
    };
    return statusMap[status] || status;
  }

  private static getApprovalStatusText(status: string): string {
    const statusMap: Record<string, string> = {
      PENDING: '待审批',
      APPROVED: '已批准',
      REJECTED: '已驳回'
    };
    return statusMap[status] || status;
  }

  static async exportMagneticFieldData(
    activeRegionId?: string,
    startDate?: string,
    endDate?: string
  ): Promise<string> {
    const query: any = { status: 'ANALYSIS_DONE' };
    
    if (activeRegionId) {
      query.activeRegionId = activeRegionId;
    }
    if (startDate && endDate) {
      query.observationDate = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const tasks = await SimulationTask.find(query).sort({ observationDate: 1 });

    const exportDir = path.join(process.cwd(), 'exports');
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }

    const filename = `magnetic_field_data_${Date.now()}.csv`;
    const filePath = path.join(exportDir, filename);

    const csvWriter = createObjectCsvWriter({
      path: filePath,
      header: [
        { id: 'taskNo', title: '任务编号' },
        { id: 'taskName', title: '任务名称' },
        { id: 'activeRegionId', title: '活动区编号' },
        { id: 'observationDate', title: '观测日期' },
        { id: 'freeEnergy', title: '自由能(erg)' },
        { id: 'instabilityIndex', title: '不稳定性指数' },
        { id: 'cmeProbability', title: 'CME概率' },
        { id: 'flareIntensity', title: '耀斑强度' }
      ]
    });

    const records = tasks.map(task => ({
      taskNo: task.taskNo,
      taskName: task.taskName,
      activeRegionId: task.activeRegionId,
      observationDate: dayjs(task.observationDate).format('YYYY-MM-DD'),
      freeEnergy: task.freeEnergy?.toExponential(6) || '',
      instabilityIndex: task.instabilityIndex?.toFixed(4) || '',
      cmeProbability: task.cmeProbability?.toFixed(4) || '',
      flareIntensity: task.flareIntensity?.toExponential(6) || ''
    }));

    await csvWriter.writeRecords(records);
    return filePath;
  }

  static async exportAlertHistory(
    startDate?: string,
    endDate?: string,
    alertLevel?: string
  ): Promise<string> {
    const query: any = {};
    
    if (startDate && endDate) {
      query.createdAt = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }
    if (alertLevel) {
      query.alertLevel = alertLevel;
    }

    const alerts = await Alert.find(query).sort({ createdAt: -1 });

    const exportDir = path.join(process.cwd(), 'exports');
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }

    const filename = `alert_history_${Date.now()}.csv`;
    const filePath = path.join(exportDir, filename);

    const csvWriter = createObjectCsvWriter({
      path: filePath,
      header: [
        { id: 'alertId', title: '预警编号' },
        { id: 'taskNo', title: '任务编号' },
        { id: 'alertLevel', title: '预警级别' },
        { id: 'alertType', title: '预警类型' },
        { id: 'currentValue', title: '当前值' },
        { id: 'threshold', title: '阈值' },
        { id: 'status', title: '状态' },
        { id: 'createdAt', title: '创建时间' },
        { id: 'reviewerName', title: '复核人' },
        { id: 'reviewTime', title: '复核时间' }
      ]
    });

    const records = alerts.map(alert => ({
      alertId: alert._id.toString(),
      taskNo: alert.taskNo,
      alertLevel: this.getAlertLevelText(alert.alertLevel),
      alertType: this.getAlertTypeText(alert.alertType),
      currentValue: alert.currentValue,
      threshold: alert.threshold,
      status: this.getAlertStatusText(alert.status),
      createdAt: dayjs(alert.createdAt).format('YYYY-MM-DD HH:mm:ss'),
      reviewerName: alert.reviewerName || '',
      reviewTime: alert.reviewTime ? dayjs(alert.reviewTime).format('YYYY-MM-DD HH:mm:ss') : ''
    }));

    await csvWriter.writeRecords(records);
    return filePath;
  }
}
