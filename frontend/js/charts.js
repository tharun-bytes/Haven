/* ==========================================================================
   HEAVEN Canvas Visualizers: CSI Heatmap & Variance Waveform
   ========================================================================== */

const ChartVisualizer = {
  // Color palette interpolation for CSI Amplitude Waterfall
  getHeatmapColor(val, min = 0, max = 35) {
    const norm = Math.max(0, Math.min(1, (val - min) / (max - min)));
    // Multi-stop gradient: Dark Navy -> Deep Teal -> Mint -> Coral Spike
    if (norm < 0.3) {
      const t = norm / 0.3;
      const r = Math.round(11 + t * (15 - 11));
      const g = Math.round(30 + t * (118 - 30));
      const b = Math.round(36 + t * (110 - 36));
      return `rgb(${r},${g},${b})`;
    } else if (norm < 0.7) {
      const t = (norm - 0.3) / 0.4;
      const r = Math.round(15 + t * (20 - 15));
      const g = Math.round(118 + t * (184 - 118));
      const b = Math.round(110 + t * (166 - 110));
      return `rgb(${r},${g},${b})`;
    } else if (norm < 0.9) {
      const t = (norm - 0.7) / 0.2;
      const r = Math.round(20 + t * (204 - 20));
      const g = Math.round(184 + t * (251 - 184));
      const b = Math.round(166 + t * (241 - 166));
      return `rgb(${r},${g},${b})`;
    } else {
      const t = (norm - 0.9) / 0.1;
      const r = Math.round(204 + t * (249 - 204));
      const g = Math.round(251 - t * (251 - 112));
      const b = Math.round(241 - t * (241 - 102));
      return `rgb(${r},${g},${b})`;
    }
  },

  renderHeatmap(canvas, subcarrierHistory) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    ctx.fillStyle = '#07161B';
    ctx.fillRect(0, 0, width, height);

    if (!subcarrierHistory || subcarrierHistory.length === 0) {
      ctx.fillStyle = '#6B7280';
      ctx.font = '12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('Awaiting CSI Stream...', width / 2, height / 2);
      return;
    }

    const timeSteps = subcarrierHistory.length;
    const subcarriers = subcarrierHistory[0].length || 52;
    const cellWidth = width / timeSteps;
    const cellHeight = height / subcarriers;

    for (let t = 0; t < timeSteps; t++) {
      const frame = subcarrierHistory[t];
      for (let s = 0; s < subcarriers; s++) {
        const val = frame[s] || 0;
        ctx.fillStyle = this.getHeatmapColor(val);
        // Draw subcarriers from top to bottom
        ctx.fillRect(t * cellWidth, s * cellHeight, cellWidth + 0.5, cellHeight + 0.5);
      }
    }

    // Grid overlays & frequency labels
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let s = 10; s < subcarriers; s += 10) {
      ctx.beginPath();
      ctx.moveTo(0, s * cellHeight);
      ctx.lineTo(width, s * cellHeight);
      ctx.stroke();
    }
  },

  renderVarianceWaveform(canvas, varianceHistory) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    ctx.fillStyle = '#07161B';
    ctx.fillRect(0, 0, width, height);

    // Draw baseline threshold grid
    const highThresholdY = height * 0.35; // Disturbance threshold
    const lowThresholdY = height * 0.75; // Stillness threshold

    ctx.strokeStyle = 'rgba(249, 112, 102, 0.35)'; // Coral alert threshold line
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(0, highThresholdY);
    ctx.lineTo(width, highThresholdY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(20, 184, 166, 0.3)'; // Teal normal threshold line
    ctx.beginPath();
    ctx.moveTo(0, lowThresholdY);
    ctx.lineTo(width, lowThresholdY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Threshold labels
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(249, 112, 102, 0.7)';
    ctx.fillText('DISTURBANCE THRESHOLD', 10, highThresholdY - 4);
    ctx.fillStyle = 'rgba(20, 184, 166, 0.7)';
    ctx.fillText('STILLNESS BASELINE', 10, lowThresholdY - 4);

    if (!varianceHistory || varianceHistory.length < 2) {
      ctx.fillStyle = '#6B7280';
      ctx.textAlign = 'center';
      ctx.fillText('Awaiting Variance Telemetry...', width / 2, height / 2);
      return;
    }

    const maxVal = 20.0;
    const step = width / (varianceHistory.length - 1);

    // Fill gradient under curve
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, 'rgba(20, 184, 166, 0.4)');
    grad.addColorStop(1, 'rgba(15, 118, 110, 0.02)');

    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let i = 0; i < varianceHistory.length; i++) {
      const val = Math.min(maxVal, varianceHistory[i]);
      const y = height - (val / maxVal) * (height - 20) - 10;
      const x = i * step;
      if (i === 0) ctx.lineTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Draw main waveform stroke
    ctx.beginPath();
    for (let i = 0; i < varianceHistory.length; i++) {
      const val = Math.min(maxVal, varianceHistory[i]);
      const y = height - (val / maxVal) * (height - 20) - 10;
      const x = i * step;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = '#2DD4BF';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Pulse dot on latest value
    const latestVal = varianceHistory[varianceHistory.length - 1];
    const latestY = height - (Math.min(maxVal, latestVal) / maxVal) * (height - 20) - 10;
    ctx.fillStyle = latestVal > 12.0 ? '#F97066' : '#2DD4BF';
    ctx.beginPath();
    ctx.arc(width - 2, latestY, 4, 0, Math.PI * 2);
    ctx.fill();
  }
};

window.ChartVisualizer = ChartVisualizer;
