import SimulationTask from '../models/SimulationTask';
import Alert from '../models/Alert';
import PDFDocument from 'pdfkit';
import { createObjectCsvWriter } from 'csv-writer';
import fs from 'fs';
import path from 'path';
import dayjs from 'dayjs';

const PAGE_WIDTH = 500;
const LEFT_MARGIN = 50;
const CHART_WIDTH = 400;
const CHART_HEIGHT = 200;

export class ReportService {
  static async generateSimulationReport(taskId: string): Promise<Buffer> {
    const task = await SimulationTask.findById(taskId).populate('createdBy');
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

      this.drawHeader(doc, task);
      this.drawTaskInfo(doc, task);
      this.drawFlareChart(doc, task);
      this.drawCmeDescription(doc, task);
      this.drawGeomagneticTable(doc, task);
      this.drawAlertSummary(doc, alerts);
      this.drawFooter(doc);

      doc.end();
    });
  }

  private static drawHeader(doc: PDFKit.PDFDocument, task: any): void {
    doc.rect(0, 0, 595, 90).fill('#1a3a5c');

    doc
      .fontSize(20)
      .font('Helvetica-Bold')
      .fillColor('#ffffff')
      .text('太阳活动模拟与空间天气预警报告', 0, 30, { align: 'center', width: 595 });

    doc
      .fontSize(9)
      .font('Helvetica')
      .fillColor('#b0c4de')
      .text('Solar Activity Simulation & Space Weather Alert Report', 0, 60, { align: 'center', width: 595 });

    doc.fillColor('#000000');
    doc.y = 110;
  }

  private static drawTaskInfo(doc: PDFKit.PDFDocument, task: any): void {
    doc.fontSize(14).font('Helvetica-Bold').text('一、任务概览', LEFT_MARGIN, doc.y);
    doc.moveDown(0.5);

    const info = [
      ['任务编号', task.taskNo],
      ['任务名称', task.taskName],
      ['活动区编号', task.activeRegionId],
      ['观测日期', dayjs(task.observationDate).format('YYYY-MM-DD')],
      ['当前状态', this.getStatusText(task.status)],
      ['迭代进度', `${task.currentIteration || 0} / ${task.totalIterations || 100}`],
      ['自由能 (erg)', task.freeEnergy?.toExponential(4) || 'N/A'],
      ['CME概率', task.cmeProbability ? `${(task.cmeProbability * 100).toFixed(1)}%` : 'N/A'],
      ['不稳定性指数', task.instabilityIndex?.toFixed(4) || 'N/A']
    ];

    const labelWidth = 100;
    const valueWidth = 150;
    const rowHeight = 22;

    info.forEach((row, i) => {
      const x = LEFT_MARGIN + (i % 2) * (labelWidth + valueWidth);
      const y = doc.y + Math.floor(i / 2) * rowHeight;

      doc.rect(x, y, labelWidth, rowHeight).fill('#f0f5ff');
      doc.fontSize(9).font('Helvetica').fillColor('#666666');
      doc.text(row[0], x + 8, y + 6, { width: labelWidth - 16 });

      doc.rect(x + labelWidth, y, valueWidth, rowHeight).fill('#ffffff');
      doc.font('Helvetica-Bold').fillColor('#000000');
      doc.text(row[1], x + labelWidth + 8, y + 6, { width: valueWidth - 16 });
    });

    doc.y = doc.y + Math.ceil(info.length / 2) * rowHeight + 20;
    doc.fillColor('#000000');
  }

  private static drawFlareChart(doc: PDFKit.PDFDocument, task: any): void {
    doc.fontSize(14).font('Helvetica-Bold').text('二、耀斑强度曲线', LEFT_MARGIN, doc.y);
    doc.moveDown(0.5);

    const curve = task.simulationResult?.flareIntensityCurve;
    if (!curve || curve.length === 0) {
      doc.fontSize(11).font('Helvetica').text('无耀斑强度数据');
      doc.moveDown(1);
      return;
    }

    const chartX = LEFT_MARGIN + 40;
    const chartY = doc.y;
    const chartW = CHART_WIDTH;
    const chartH = CHART_HEIGHT;

    doc.rect(chartX, chartY, chartW, chartH).stroke('#cccccc').fill('#fafbfc');

    const maxVal = Math.max(...curve);
    const minVal = 0;
    const range = maxVal - minVal || 1;

    const plotL = 40;
    const plotR = 20;
    const plotT = 20;
    const plotB = 30;

    for (let i = 0; i <= 5; i++) {
      const y = chartY + plotT + (chartH - plotT - plotB) * (1 - i / 5);
      const val = minVal + range * i / 5;
      doc.moveTo(chartX + plotL, y).lineTo(chartX + chartW - plotR, y).stroke('#e0e0e0');
      doc.fontSize(7).font('Helvetica').fillColor('#999999');
      doc.text(val.toExponential(1), chartX + 2, y - 3, { width: plotL - 6, align: 'right' });
    }

    const stepX = Math.max(1, Math.floor(curve.length / 6));
    for (let i = 0; i < curve.length; i += stepX) {
      const x = chartX + plotL + (i / (curve.length - 1)) * (chartW - plotL - plotR);
      doc.fontSize(7).fillColor('#666666');
      doc.text(`${i}h`, x - 10, chartY + chartH - plotB + 8, { width: 25, align: 'center' });
    }

    doc.strokeColor('#1890ff').lineWidth(2);
    for (let i = 0; i < curve.length; i++) {
      const x = chartX + plotL + (i / (curve.length - 1)) * (chartW - plotL - plotR);
      const y = chartY + plotT + (chartH - plotT - plotB) * (1 - (curve[i] - minVal) / range);
      if (i === 0) {
        doc.moveTo(x, y);
      } else {
        doc.lineTo(x, y);
      }
    }
    doc.stroke();

    const peakIdx = curve.indexOf(maxVal);
    const peakX = chartX + plotL + (peakIdx / (curve.length - 1)) * (chartW - plotL - plotR);
    const peakY = chartY + plotT + (chartH - plotT - plotB) * (1 - (maxVal - minVal) / range);
    doc.circle(peakX, peakY, 4).fill('#ff4d4f');
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#ff4d4f')
      .text(`峰值: ${maxVal.toExponential(2)} W/m²`, peakX + 8, peakY - 5);

    doc.fontSize(8).font('Helvetica-Bold').fillColor('#333333')
      .text('耀斑强度 Flare Intensity (W/m²)', chartX + plotL, chartY + 5);
    doc.fontSize(7).font('Helvetica').fillColor('#666666')
      .text('时间 Time (hours)', chartX + chartW - 80, chartY + chartH - 10);

    doc.y = chartY + chartH + 30;
    doc.fillColor('#000000');
  }

  private static drawCmeDescription(doc: PDFKit.PDFDocument, task: any): void {
    doc.fontSize(14).font('Helvetica-Bold').text('三、CME三维传播分析', LEFT_MARGIN, doc.y);
    doc.moveDown(0.5);

    const cmeData = task.simulationResult?.cme3dData;

    doc.fontSize(10).font('Helvetica').fillColor('#000000');

    if (cmeData) {
      const isHalo = cmeData.isHaloCME;
      const speed = cmeData.speed || 0;
      const arrival = cmeData.estimatedArrivalHours || 0;
      const angWidth = cmeData.angularWidth || 0;
      const dir = cmeData.propagationDirection || { x: 1, y: 0, z: 0 };

      doc.text(`本次模拟检测到${isHalo ? '全晕CME（Halo CME）' : '偏晕CME'}事件。CME从活动区 ${task.activeRegionId} 爆发后，向行星际空间传播。`);
      doc.moveDown(0.5);

      doc.font('Helvetica-Bold').text('传播模型参数：', { continued: false });
      doc.font('Helvetica');
      doc.text(`  • 初始速度：${speed} km/s${speed > 1000 ? '（快速CME，可能驱动行星际激波）' : '（中速CME）'}`);
      doc.text(`  • 角宽度：${angWidth}°${isHalo ? '（全晕事件，对地效应显著）' : ''}`);
      doc.text(`  • 传播方向：经度 ${(Math.atan2(dir.y, dir.x) * 180 / Math.PI).toFixed(1)}°，纬度 ${(Math.asin(dir.z) * 180 / Math.PI).toFixed(1)}°`);
      doc.text(`  • 方向向量：(${dir.x?.toFixed(3)}, ${dir.y?.toFixed(3)}, ${dir.z?.toFixed(3)})`);
      doc.moveDown(0.5);

      doc.font('Helvetica-Bold').text('地球到达预测：', { continued: false });
      doc.font('Helvetica');
      doc.text(`根据DBM拖曳模型预测，CME预计在约 ${arrival} 小时（${(arrival / 24).toFixed(1)} 天）后到达地球轨道。${isHalo ? '由于该CME为全晕事件，传播方向接近日地连线，建议密切关注地磁效应。' : '该CME传播方向偏离日地连线，对地直接冲击概率较低。'}`);
    } else {
      doc.text('本次模拟未检测到CME事件。当前CME触发概率为 ' + (task.cmeProbability ? (task.cmeProbability * 100).toFixed(1) : '0') + '%，未达到触发阈值。');
    }

    doc.moveDown(1);
  }

  private static drawGeomagneticTable(doc: PDFKit.PDFDocument, task: any): void {
    doc.fontSize(14).font('Helvetica-Bold').text('四、地磁指数预测', LEFT_MARGIN, doc.y);
    doc.moveDown(0.5);

    const kpData = task.simulationResult?.geomagneticIndices?.kpPrediction;
    const dstData = task.simulationResult?.geomagneticIndices?.dstPrediction;

    if (!kpData || kpData.length === 0) {
      doc.fontSize(10).font('Helvetica').text('无地磁指数预测数据');
      doc.moveDown(1);
      return;
    }

    const tableX = LEFT_MARGIN;
    const colW = PAGE_WIDTH / 7;
    const rowH = 22;

    const timePoints = ['T+0h', 'T+4h', 'T+8h', 'T+12h', 'T+16h', 'T+20h', 'T+24h'];
    const step = Math.max(1, Math.floor(kpData.length / 6));
    const sampledKp = [kpData[0]];
    for (let i = 1; i < 6; i++) sampledKp.push(kpData[Math.min(i * step, kpData.length - 1)]);
    sampledKp.push(kpData[kpData.length - 1]);

    const sampledDst = dstData ? [dstData[0]] : sampledKp.map(() => 0);
    if (dstData && dstData.length > 0) {
      for (let i = 1; i < 6; i++) sampledDst.push(dstData[Math.min(i * step, dstData.length - 1)]);
      sampledDst.push(dstData[dstData.length - 1]);
    }

    doc.rect(tableX, doc.y, PAGE_WIDTH, rowH).fill('#1a3a5c');
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#ffffff');
    timePoints.forEach((h, i) => {
      doc.text(h, tableX + i * colW, doc.y + 6, { width: colW, align: 'center' });
    });

    const headerY = doc.y;
    doc.y = headerY + rowH;

    doc.rect(tableX, doc.y, PAGE_WIDTH, rowH).fill('#f0f5ff');
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#333333');
    doc.text('Kp指数', tableX, doc.y + 6, { width: colW, align: 'center' });
    sampledKp.forEach((v, i) => {
      const color = v >= 7 ? '#ff4d4f' : v >= 5 ? '#fa8c16' : '#333333';
      doc.fillColor(color).text(v.toFixed(1), tableX + (i + 1) * colW, doc.y - rowH + 6, { width: colW, align: 'center' });
    });

    const kpY = doc.y;
    doc.y = kpY + rowH;

    doc.rect(tableX, doc.y, PAGE_WIDTH, rowH).fill('#ffffff');
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#333333');
    doc.text('Dst (nT)', tableX, doc.y + 6, { width: colW, align: 'center' });
    sampledDst.forEach((v, i) => {
      const color = v <= -100 ? '#ff4d4f' : v <= -50 ? '#fa8c16' : '#333333';
      doc.fillColor(color).text(Math.round(v).toString(), tableX + (i + 1) * colW, doc.y - rowH + 6, { width: colW, align: 'center' });
    });

    const dstY = doc.y;
    doc.y = dstY + rowH;

    doc.rect(tableX, doc.y, PAGE_WIDTH, rowH).fill('#f0f5ff');
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#333333');
    doc.text('磁暴等级', tableX, doc.y + 6, { width: colW, align: 'center' });
    sampledKp.forEach((v, i) => {
      const level = this.getStormLevel(v);
      const color = v >= 7 ? '#ff4d4f' : v >= 5 ? '#fa8c16' : v >= 4 ? '#faad14' : '#52c41a';
      doc.fillColor(color).text(level, tableX + (i + 1) * colW, doc.y - rowH + 6, { width: colW, align: 'center' });
    });

    doc.y = doc.y + rowH + 20;
    doc.fillColor('#000000');

    doc.fontSize(8).font('Helvetica').fillColor('#999999');
    doc.text('注: Kp ≥ 5 为地磁暴阈值；Dst ≤ -100 nT 为强磁暴指标。红色表示超限值。');
    doc.moveDown(1);
  }

  private static drawAlertSummary(doc: PDFKit.PDFDocument, alerts: any[]): void {
    doc.fontSize(14).font('Helvetica-Bold').text('五、预警记录', LEFT_MARGIN, doc.y);
    doc.moveDown(0.5);

    if (alerts.length === 0) {
      doc.fontSize(10).font('Helvetica').text('本任务无预警记录。');
      doc.moveDown(1);
      return;
    }

    alerts.forEach((alert, i) => {
      const color = alert.alertLevel === 'LEVEL3' ? '#ff4d4f' : alert.alertLevel === 'LEVEL2' ? '#fa8c16' : '#faad14';
      doc.rect(LEFT_MARGIN, doc.y, 4, 20).fill(color);
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#000000');
      doc.text(`预警 ${i + 1}: ${this.getAlertLevelText(alert.alertLevel)} - ${this.getAlertTypeText(alert.alertType)}`, LEFT_MARGIN + 12, doc.y + 3);
      doc.fontSize(9).font('Helvetica').fillColor('#666666');
      doc.text(`  阈值: ${alert.threshold?.toExponential(2)}  |  当前值: ${alert.currentValue?.toExponential(2)}  |  状态: ${this.getAlertStatusText(alert.status)}`, { indent: 0 });
      doc.moveDown(0.5);
    });

    doc.moveDown(0.5);
  }

  private static drawFooter(doc: PDFKit.PDFDocument): void {
    doc.moveTo(LEFT_MARGIN, doc.y).lineTo(LEFT_MARGIN + PAGE_WIDTH, doc.y).stroke('#cccccc');
    doc.moveDown(0.5);
    doc.fontSize(8).fillColor('#999999').text(
      '本报告由太阳活动与空间天气实时模拟与预警平台自动生成 | 报告数据仅供参考',
      LEFT_MARGIN, doc.y, { align: 'center', width: PAGE_WIDTH }
    );
  }

  private static getStormLevel(kp: number): string {
    if (kp >= 9) return 'G5极端';
    if (kp >= 8) return 'G4严重';
    if (kp >= 7) return 'G3强烈';
    if (kp >= 5) return 'G2中等';
    if (kp >= 4) return 'G1轻微';
    return '平静';
  }

  private static getStatusText(status: string): string {
    const map: Record<string, string> = {
      PENDING_SUBMIT: '待提交', DATA_VALIDATION: '数据校验', MODEL_INIT: '模型初始化',
      ITERATING: '迭代计算', ANALYSIS_DONE: '分析完成', ERROR_ROLLBACK: '异常回退', PAUSED: '已暂停'
    };
    return map[status] || status;
  }

  private static getAlertLevelText(level: string): string {
    const map: Record<string, string> = { LEVEL1: '一级预警', LEVEL2: '二级预警', LEVEL3: '三级预警' };
    return map[level] || level;
  }

  private static getAlertTypeText(type: string): string {
    const map: Record<string, string> = { FREE_ENERGY: '自由能超限', INSTABILITY: '不稳定性预警', CME_PROBABILITY: 'CME高概率' };
    return map[type] || type;
  }

  private static getAlertStatusText(status: string): string {
    const map: Record<string, string> = { PENDING: '待处理', REVIEWED: '已复核', APPROVED: '已批准', REJECTED: '已驳回' };
    return map[status] || status;
  }

  static async exportMagneticFieldData(
    activeRegionId?: string,
    startDate?: string,
    endDate?: string
  ): Promise<string> {
    const query: any = { status: 'ANALYSIS_DONE' };
    if (activeRegionId) query.activeRegionId = activeRegionId;
    if (startDate && endDate) {
      query.observationDate = { $gte: new Date(startDate), $lte: new Date(endDate) };
    }

    const tasks = await SimulationTask.find(query).sort({ observationDate: 1 });
    const exportDir = path.join(process.cwd(), 'exports');
    if (!fs.existsSync(exportDir)) fs.mkdirSync(exportDir, { recursive: true });

    const filePath = path.join(exportDir, `magnetic_field_${Date.now()}.csv`);
    const writer = createObjectCsvWriter({
      path: filePath,
      header: [
        { id: 'taskNo', title: '任务编号' },
        { id: 'activeRegionId', title: '活动区' },
        { id: 'freeEnergy', title: '自由能(erg)' },
        { id: 'instabilityIndex', title: '不稳定性' },
        { id: 'cmeProbability', title: 'CME概率' }
      ]
    });

    await writer.writeRecords(tasks.map(t => ({
      taskNo: t.taskNo,
      activeRegionId: t.activeRegionId,
      freeEnergy: t.freeEnergy?.toExponential(6) || '',
      instabilityIndex: t.instabilityIndex?.toFixed(4) || '',
      cmeProbability: t.cmeProbability?.toFixed(4) || ''
    })));

    return filePath;
  }

  static async exportAlertHistory(
    startDate?: string,
    endDate?: string,
    alertLevel?: string
  ): Promise<string> {
    const query: any = {};
    if (startDate && endDate) query.createdAt = { $gte: new Date(startDate), $lte: new Date(endDate) };
    if (alertLevel) query.alertLevel = alertLevel;

    const alerts = await Alert.find(query).sort({ createdAt: -1 });
    const exportDir = path.join(process.cwd(), 'exports');
    if (!fs.existsSync(exportDir)) fs.mkdirSync(exportDir, { recursive: true });

    const filePath = path.join(exportDir, `alert_history_${Date.now()}.csv`);
    const writer = createObjectCsvWriter({
      path: filePath,
      header: [
        { id: 'alertId', title: '预警编号' },
        { id: 'taskNo', title: '任务编号' },
        { id: 'alertLevel', title: '级别' },
        { id: 'alertType', title: '类型' },
        { id: 'status', title: '状态' },
        { id: 'createdAt', title: '时间' }
      ]
    });

    await writer.writeRecords(alerts.map(a => ({
      alertId: a._id.toString(),
      taskNo: a.taskNo,
      alertLevel: this.getAlertLevelText(a.alertLevel),
      alertType: this.getAlertTypeText(a.alertType),
      status: this.getAlertStatusText(a.status),
      createdAt: dayjs(a.createdAt).format('YYYY-MM-DD HH:mm:ss')
    })));

    return filePath;
  }
}
