import SimulationTask from '../models/SimulationTask';
import Alert from '../models/Alert';
import PDFDocument from 'pdfkit';
import { createObjectCsvWriter } from 'csv-writer';
import fs from 'fs';
import path from 'path';
import dayjs from 'dayjs';

const PAGE_WIDTH = 495;
const LEFT_MARGIN = 50;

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
        margin: 50,
        bufferPages: true
      });

      const buffers: Buffer[] = [];
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      this.addReportHeader(doc, task);
      this.addTaskOverview(doc, task);
      this.addSimulationResults(doc, task);
      this.addFlareIntensityChart(doc, task);
      this.addGeomagneticIndexTable(doc, task);
      this.addCMEAnalysis(doc, task);
      this.addAlertHistory(doc, alerts);
      this.addApprovalStatus(doc, task);
      this.addReportFooter(doc);

      doc.end();
    });
  }

  private static addReportHeader(doc: PDFKit.PDFDocument, task: any): void {
    doc.rect(0, 0, 595, 100).fill('#1a3a5c');

    doc
      .fontSize(22)
      .font('Helvetica-Bold')
      .fillColor('#ffffff')
      .text('太阳活动模拟与预警报告', 50, 30, { align: 'center', width: PAGE_WIDTH });

    doc
      .fontSize(10)
      .font('Helvetica')
      .fillColor('#b0c4de')
      .text(`Solar Activity Simulation & Space Weather Alert Report`, 50, 60, { align: 'center', width: PAGE_WIDTH });

    doc.fillColor('#000000');
    doc.y = 120;

    doc
      .fontSize(9)
      .font('Helvetica')
      .fillColor('#666666')
      .text(`报告编号: ${task.taskNo}-RPT-${Date.now()}`, LEFT_MARGIN, doc.y, { align: 'left', width: PAGE_WIDTH / 2 })
      .text(`生成时间: ${dayjs().format('YYYY-MM-DD HH:mm:ss')}`, LEFT_MARGIN + PAGE_WIDTH / 2, doc.y - 12, { align: 'right', width: PAGE_WIDTH / 2 });

    doc.moveDown(0.5);
    this.addDivider(doc);
    doc.moveDown(1);
  }

  private static addTaskOverview(doc: PDFKit.PDFDocument, task: any): void {
    this.addSectionTitle(doc, '一、任务概览');

    const overviewData = [
      ['任务编号', task.taskNo],
      ['任务名称', task.taskName],
      ['课题组', task.researchGroup],
      ['活动区编号', task.activeRegionId],
      ['观测日期', dayjs(task.observationDate).format('YYYY-MM-DD')],
      ['当前状态', this.getStatusText(task.status)],
      ['创建人', task.createdBy?.username || 'N/A'],
      ['创建时间', dayjs(task.createdAt).format('YYYY-MM-DD HH:mm:ss')],
      ['完成迭代', `${task.currentIteration || 0} / ${task.totalIterations || 100}`],
      ['自由能阈值', `${task.freeEnergyThreshold?.toExponential(2)} erg`]
    ];

    this.addKeyValueTable(doc, overviewData);
    doc.moveDown(1);
  }

  private static addSimulationResults(doc: PDFKit.PDFDocument, task: any): void {
    this.addSectionTitle(doc, '二、模拟关键参数');

    const maxKp = task.simulationResult?.geomagneticIndices?.kpPrediction
      ? Math.max(...task.simulationResult.geomagneticIndices.kpPrediction) : 0;
    const minDst = task.simulationResult?.geomagneticIndices?.dstPrediction
      ? Math.min(...task.simulationResult.geomagneticIndices.dstPrediction) : 0;

    const params = [
      ['自由能 (erg)', task.freeEnergy?.toExponential(4) || 'N/A'],
      ['CME触发概率', task.cmeProbability ? `${(task.cmeProbability * 100).toFixed(1)}%` : 'N/A'],
      ['不稳定性指数', task.instabilityIndex?.toFixed(4) || 'N/A'],
      ['耀斑峰值强度', task.flareIntensity?.toExponential(4) || 'N/A'],
      ['预测最大Kp指数', maxKp.toFixed(1)],
      ['预测最小Dst指数', `${minDst.toFixed(0)} nT`],
      ['地磁暴等级', this.getStormLevel(maxKp)]
    ];

    this.addKeyValueTable(doc, params);
    doc.moveDown(1);
  }

  private static addFlareIntensityChart(doc: PDFKit.PDFDocument, task: any): void {
    this.addSectionTitle(doc, '三、耀斑强度曲线');

    const curve = task.simulationResult?.flareIntensityCurve;
    if (!curve || curve.length === 0) {
      doc.fontSize(11).font('Helvetica').text('无耀斑强度数据');
      doc.moveDown(1);
      return;
    }

    const chartX = LEFT_MARGIN;
    const chartY = doc.y;
    const chartW = PAGE_WIDTH;
    const chartH = 180;

    doc.rect(chartX, chartY, chartW, chartH).stroke('#cccccc');

    const maxVal = Math.max(...curve);
    const minVal = 0;
    const range = maxVal - minVal || 1;

    const marginL = 55;
    const marginR = 15;
    const marginT = 25;
    const marginB = 30;
    const plotW = chartW - marginL - marginR;
    const plotH = chartH - marginT - marginB;

    doc.fontSize(8).font('Helvetica').fillColor('#999999');
    for (let i = 0; i <= 4; i++) {
      const y = chartY + marginT + plotH * (1 - i / 4);
      const val = minVal + range * i / 4;
      doc.text(val.toExponential(1), chartX + 2, y - 4, { width: marginL - 5, align: 'right' });
      doc.moveTo(chartX + marginL, y).lineTo(chartX + marginL + plotW, y).stroke('#e0e0e0');
    }

    doc.fontSize(8).fillColor('#666666');
    for (let i = 0; i < curve.length; i += 4) {
      const x = chartX + marginL + (i / (curve.length - 1)) * plotW;
      doc.text(`${i}h`, x - 8, chartY + chartH - marginB + 5, { width: 20, align: 'center' });
    }

    doc.strokeColor('#1890ff').lineWidth(2);
    for (let i = 0; i < curve.length; i++) {
      const x = chartX + marginL + (i / (curve.length - 1)) * plotW;
      const y = chartY + marginT + plotH * (1 - (curve[i] - minVal) / range);
      if (i === 0) {
        doc.moveTo(x, y);
      } else {
        doc.lineTo(x, y);
      }
    }
    doc.stroke();

    doc.strokeColor('#1890ff').lineWidth(0.5).fillOpacity(0.15);
    doc.moveTo(chartX + marginL, chartY + marginT + plotH);
    for (let i = 0; i < curve.length; i++) {
      const x = chartX + marginL + (i / (curve.length - 1)) * plotW;
      const y = chartY + marginT + plotH * (1 - (curve[i] - minVal) / range);
      doc.lineTo(x, y);
    }
    doc.lineTo(chartX + marginL + plotW, chartY + marginT + plotH);
    doc.fillAndStroke('#1890ff', '#1890ff');
    doc.fillOpacity(1).lineWidth(1);

    const peakIdx = curve.indexOf(maxVal);
    const peakX = chartX + marginL + (peakIdx / (curve.length - 1)) * plotW;
    const peakY = chartY + marginT + plotH * (1 - (maxVal - minVal) / range);
    doc.circle(peakX, peakY, 3).fill('#ff4d4f');
    doc.fontSize(7).font('Helvetica-Bold').fillColor('#ff4d4f')
      .text(`Peak: ${maxVal.toExponential(2)}`, peakX + 5, peakY - 5);

    doc.fontSize(9).font('Helvetica-Bold').fillColor('#333333')
      .text('Flare Intensity (W/m²)', chartX + marginL, chartY + 5);
    doc.fontSize(8).font('Helvetica').fillColor('#666666')
      .text('Time (hours)', chartX + chartW - 80, chartY + chartH - 12);

    doc.y = chartY + chartH + 15;
    doc.moveDown(1);
  }

  private static addGeomagneticIndexTable(doc: PDFKit.PDFDocument, task: any): void {
    this.addSectionTitle(doc, '四、地磁指数预测');

    const kpData = task.simulationResult?.geomagneticIndices?.kpPrediction || [];
    const dstData = task.simulationResult?.geomagneticIndices?.dstPrediction || [];

    if (kpData.length === 0) {
      doc.fontSize(11).font('Helvetica').text('无地磁指数预测数据');
      doc.moveDown(1);
      return;
    }

    const tableX = LEFT_MARGIN;
    const colW = PAGE_WIDTH / 7;
    const rowH = 18;
    const headerH = 22;

    doc.rect(tableX, doc.y, PAGE_WIDTH, headerH).fill('#1a3a5c');
    const headerY = doc.y;
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#ffffff');

    const timeHeaders = ['T+0h', 'T+4h', 'T+8h', 'T+12h', 'T+16h', 'T+20h', 'T+24h'];
    timeHeaders.forEach((h, i) => {
      doc.text(h, tableX + i * colW + 2, headerY + 6, { width: colW - 4, align: 'center' });
    });

    doc.y = headerY + headerH;

    doc.rect(tableX, doc.y, PAGE_WIDTH, rowH).fill('#f0f5ff');
    const kpY = doc.y;
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#333333');
    doc.text('Kp', tableX, kpY + 4, { width: colW, align: 'center' });

    const step = Math.max(1, Math.floor(kpData.length / 6));
    const sampledKp = [kpData[0]];
    for (let i = 1; i < 6; i++) {
      sampledKp.push(kpData[Math.min(i * step, kpData.length - 1)]);
    }
    sampledKp.push(kpData[kpData.length - 1]);

    doc.font('Helvetica').fillColor('#333333');
    sampledKp.forEach((v, i) => {
      const color = v >= 7 ? '#ff4d4f' : v >= 5 ? '#fa8c16' : '#333333';
      doc.fillColor(color).text(v.toFixed(1), tableX + (i + 1) * colW + 2, kpY + 4, { width: colW - 4, align: 'center' });
    });

    doc.y = kpY + rowH;

    doc.rect(tableX, doc.y, PAGE_WIDTH, rowH).fill('#ffffff');
    const dstY = doc.y;
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#333333');
    doc.text('Dst', tableX, dstY + 4, { width: colW, align: 'center' });

    const sampledDst = [dstData[0]];
    for (let i = 1; i < 6; i++) {
      sampledDst.push(dstData[Math.min(i * step, dstData.length - 1)]);
    }
    sampledDst.push(dstData[dstData.length - 1]);

    doc.font('Helvetica');
    sampledDst.forEach((v, i) => {
      const color = v <= -100 ? '#ff4d4f' : v <= -50 ? '#fa8c16' : '#333333';
      doc.fillColor(color).text(`${Math.round(v)}`, tableX + (i + 1) * colW + 2, dstY + 4, { width: colW - 4, align: 'center' });
    });

    doc.y = dstY + rowH;

    doc.rect(tableX, doc.y, PAGE_WIDTH, rowH).fill('#f0f5ff');
    const stormY = doc.y;
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#333333');
    doc.text('等级', tableX, stormY + 4, { width: colW, align: 'center' });

    doc.font('Helvetica');
    sampledKp.forEach((v, i) => {
      const level = this.getStormLevel(v);
      const color = v >= 7 ? '#ff4d4f' : v >= 5 ? '#fa8c16' : v >= 3 ? '#faad14' : '#52c41a';
      doc.fillColor(color).text(level, tableX + (i + 1) * colW + 2, stormY + 4, { width: colW - 4, align: 'center' });
    });

    doc.y = stormY + rowH;

    doc.rect(tableX, doc.y, PAGE_WIDTH, 1).fill('#cccccc');
    doc.moveDown(1);

    doc.fontSize(8).font('Helvetica').fillColor('#999999');
    doc.text('注: Kp ≥ 5 为地磁暴阈值；Dst ≤ -100 nT 为强磁暴指标。红色表示超限值。');
    doc.moveDown(1);
  }

  private static addCMEAnalysis(doc: PDFKit.PDFDocument, task: any): void {
    this.addSectionTitle(doc, '五、CME三维传播分析');

    const cmeData = task.simulationResult?.cme3dData;
    if (!cmeData) {
      doc.fontSize(11).font('Helvetica').text('无CME数据');
      doc.moveDown(1);
      return;
    }

    const dir = cmeData.propagationDirection;
    const isHalo = cmeData.isHaloCME;
    const speed = cmeData.speed || 0;
    const arrival = cmeData.estimatedArrivalHours;
    const angWidth = cmeData.angularWidth;
    const pointCount = cmeData.points?.length || 0;

    doc.fontSize(11).font('Helvetica').fillColor('#000000');
    doc.text(`本次模拟${isHalo ? '检测到全晕CME（Halo CME）' : '检测到偏晕CME（Partial Halo CME）'}事件。`, { lineGap: 3 });
    doc.moveDown(0.5);

    doc.text('CME三维传播模型基于GCS（Graduated Cylindrical Shell）前向拟合方法构建，采用自相似膨胀假设，结合太阳风背景拖曳模型（DBM）计算行星际传播过程。具体参数如下：', { lineGap: 3 });
    doc.moveDown(0.5);

    const cmeParams = [
      ['CME类型', isHalo ? '全晕CME (Halo CME)' : '偏晕CME'],
      ['投影速度', `${speed} km/s`],
      ['角宽度', `${angWidth}°`],
      ['传播方向 (经度)', `${(Math.atan2(dir?.y || 0, dir?.x || 1) * 180 / Math.PI).toFixed(1)}°`],
      ['传播方向 (纬度)', `${(Math.asin(dir?.z || 0) * 180 / Math.PI).toFixed(1)}°`],
      ['方向向量', `(${dir?.x?.toFixed(3)}, ${dir?.y?.toFixed(3)}, ${dir?.z?.toFixed(3)})`],
      ['预计到达地球时间', `${arrival} 小时后`],
      ['3D模型网格点数', `${pointCount}`]
    ];

    this.addKeyValueTable(doc, cmeParams);
    doc.moveDown(0.5);

    doc.fontSize(11).font('Helvetica').fillColor('#000000');
    doc.text('传播过程描述：', { continued: false });
    doc.moveDown(0.3);
    doc.fontSize(10);

    const arrivalDays = (arrival / 24).toFixed(1);
    const isFast = speed > 1000;

    doc.text(`CME从活动区 ${task.activeRegionId} 爆发后，以约 ${speed} km/s 的初始速度向行星际空间传播。${isFast ? '该CME速度较高，属于快速CME事件，可能在传播过程中驱动激波。' : '该CME速度适中，传播过程中受太阳风拖曳效应影响逐渐减速。'}根据DBM模型预测，CME预计在约 ${arrival} 小时（${arrivalDays} 天）后到达地球轨道。${isHalo ? '由于该CME为全晕事件，传播方向接近日地连线，对地效应可能较为显著。' : '该CME传播方向偏离日地连线，对地直接冲击概率较低，但仍需关注侧面影响。'}`, { lineGap: 3 });

    doc.moveDown(1);
  }

  private static addAlertHistory(doc: PDFKit.PDFDocument, alerts: any[]): void {
    this.addSectionTitle(doc, '六、预警历史');

    if (alerts.length === 0) {
      doc.fontSize(11).font('Helvetica').text('本任务无预警记录。');
      doc.moveDown(1);
      return;
    }

    alerts.forEach((alert, index) => {
      const levelColor = alert.alertLevel === 'LEVEL3' ? '#ff4d4f' : alert.alertLevel === 'LEVEL2' ? '#fa8c16' : '#faad14';

      doc.rect(LEFT_MARGIN, doc.y, PAGE_WIDTH, 4).fill(levelColor);
      doc.y += 8;

      doc.fontSize(11).font('Helvetica-Bold').fillColor('#000000');
      doc.text(`预警 ${index + 1}: ${this.getAlertLevelText(alert.alertLevel)} - ${this.getAlertTypeText(alert.alertType)}`);

      doc.fontSize(10).font('Helvetica').fillColor('#333333');
      doc.text(`触发时间: ${dayjs(alert.createdAt).format('YYYY-MM-DD HH:mm:ss')}`);
      doc.text(`阈值: ${alert.threshold?.toExponential(2)}  |  当前值: ${alert.currentValue?.toExponential(2)}  |  超出: ${((alert.currentValue / alert.threshold - 1) * 100).toFixed(1)}%`);
      doc.text(`状态: ${this.getAlertStatusText(alert.status)}`);
      if (alert.reviewerName) {
        doc.text(`复核人: ${alert.reviewerName}  |  复核时间: ${alert.reviewTime ? dayjs(alert.reviewTime).format('YYYY-MM-DD HH:mm:ss') : '-'}`);
      }

      doc.moveDown(0.8);
    });

    doc.moveDown(1);
  }

  private static addApprovalStatus(doc: PDFKit.PDFDocument, task: any): void {
    this.addSectionTitle(doc, '七、审批状态');

    const approvals = task.approvals || [];
    if (approvals.length === 0) {
      doc.fontSize(11).font('Helvetica').text('暂无审批记录。');
      doc.moveDown(1);
      return;
    }

    approvals.forEach((approval: any) => {
      const statusColor = approval.status === 'APPROVED' ? '#52c41a' : approval.status === 'REJECTED' ? '#ff4d4f' : '#fa8c16';

      doc.fontSize(11).font('Helvetica-Bold').fillColor('#000000');
      doc.text(`${approval.level === 'EXPERT' ? '第一级：太阳物理专家验证' : '第二级：空间天气中心确认'}`);

      doc.fontSize(10).font('Helvetica').fillColor('#333333');
      doc.text(`状态: `, { continued: true }).fillColor(statusColor).text(this.getApprovalStatusText(approval.status));

      doc.fillColor('#333333');
      if (approval.approverName) {
        doc.text(`审批人: ${approval.approverName}`);
      }
      if (approval.approvedAt) {
        doc.text(`审批时间: ${dayjs(approval.approvedAt).format('YYYY-MM-DD HH:mm:ss')}`);
      }
      if (approval.comments) {
        doc.text(`审批意见: ${approval.comments}`);
      }
      doc.moveDown(0.8);
    });

    doc.moveDown(1);
  }

  private static addReportFooter(doc: PDFKit.PDFDocument): void {
    this.addDivider(doc);
    doc.moveDown(0.5);

    doc
      .fontSize(8)
      .fillColor('#999999')
      .text('本报告由太阳活动与空间天气实时模拟与预警平台自动生成', 50, doc.y, { align: 'center', width: PAGE_WIDTH })
      .text('Solar Activity Simulation & Space Weather Alert Platform | Auto-generated Report', { align: 'center', width: PAGE_WIDTH })
      .text('报告数据仅供参考，具体决策请结合实际观测', { align: 'center', width: PAGE_WIDTH });
  }

  private static addSectionTitle(doc: PDFKit.PDFDocument, title: string): void {
    doc.rect(LEFT_MARGIN, doc.y, 4, 16).fill('#1a3a5c');
    doc
      .fontSize(14)
      .font('Helvetica-Bold')
      .fillColor('#1a3a5c')
      .text(title, LEFT_MARGIN + 10, doc.y, { width: PAGE_WIDTH - 10 });
    doc.moveDown(0.5);
  }

  private static addDivider(doc: PDFKit.PDFDocument): void {
    doc.moveTo(LEFT_MARGIN, doc.y).lineTo(LEFT_MARGIN + PAGE_WIDTH, doc.y).stroke('#cccccc');
  }

  private static addKeyValueTable(doc: PDFKit.PDFDocument, data: string[][]): void {
    const labelW = 150;
    const valueW = PAGE_WIDTH - labelW;
    const rowH = 20;

    data.forEach((row, i) => {
      const y = doc.y;
      if (y > 720) {
        doc.addPage();
      }

      const bgColor = i % 2 === 0 ? '#f7f9fc' : '#ffffff';
      doc.rect(LEFT_MARGIN, doc.y, PAGE_WIDTH, rowH).fill(bgColor);

      doc.fontSize(10).font('Helvetica').fillColor('#666666');
      doc.text(row[0], LEFT_MARGIN + 8, doc.y + 5, { width: labelW - 16 });

      doc.font('Helvetica-Bold').fillColor('#000000');
      doc.text(row[1], LEFT_MARGIN + labelW, y + 5, { width: valueW - 8 });

      doc.y = y + rowH;
    });

    doc.rect(LEFT_MARGIN, doc.y - rowH, PAGE_WIDTH, 0.5).fill('#e0e0e0');
    doc.rect(LEFT_MARGIN, doc.y, PAGE_WIDTH, 0.5).fill('#e0e0e0');
  }

  private static getStormLevel(kp: number): string {
    if (kp >= 9) return 'G5-极端';
    if (kp >= 8) return 'G4-严重';
    if (kp >= 7) return 'G3-强烈';
    if (kp >= 5) return 'G2-中等';
    if (kp >= 4) return 'G1-轻微';
    return '平静';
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
