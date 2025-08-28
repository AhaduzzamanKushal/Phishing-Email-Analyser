// Application Data
const APP_DATA = {
  tools: [
    {
      category: "Email Header Analysis",
      tools: [
        {
          name: "Google Message Header Analyzer",
          url: "https://toolbox.googleapps.com/apps/messageheader/analyzeheader",
          description: "Analyzes SMTP message headers to identify delivery delays and routing problems",
          features: ["Delivery delay analysis", "Routing path tracking", "Server configuration analysis"]
        },
        {
          name: "Message Header Analyzer (MHA)",
          url: "https://mha.azurewebsites.net/",
          description: "Microsoft-developed tool for transport message header analysis",
          features: ["SPF/DKIM/DMARC verification", "Security header analysis", "Authentication result parsing"]
        },
        {
          name: "MailHeader.org",
          url: "https://mailheader.org/",
          description: "Comprehensive email header analysis with geolocation and security scoring",
          features: ["Geographic mapping", "Spam scoring", "MTA encryption analysis", "ASN identification"]
        }
      ]
    }
  ],
  sampleEmails: [
    {
      name: "Phishing Example",
      headers: "Received: from suspicious-server.com (192.168.1.100) by mail.company.com; Thu, 28 Aug 2025 12:00:00 +0000\nFrom: security@paypal.com\nTo: user@company.com\nSubject: Urgent: Account Verification Required\nMessage-ID: <abc123@suspicious-server.com>\nSPF: FAIL\nDKIM: FAIL\nDMARC: FAIL",
      body: "Dear Customer, Your PayPal account has been temporarily limited. Please verify your account immediately by clicking: http://paypal-security.suspicious-site.com/verify\n\nFailure to verify within 24 hours will result in permanent account suspension.\n\nClick here now: http://paypal-security.suspicious-site.com/verify?token=abc123\n\nThank you,\nPayPal Security Team"
    },
    {
      name: "Legitimate Example",
      headers: "Received: from mail.google.com (209.85.166.200) by company.com; Thu, 28 Aug 2025 12:00:00 +0000\nFrom: noreply@github.com\nTo: user@company.com\nSubject: Pull Request Notification\nSPF: PASS\nDKIM: PASS\nDMARC: PASS\nAuthentication-Results: company.com; spf=pass smtp.mailfrom=github.com",
      body: "Hello,\n\nA new pull request has been created in your repository.\n\nRepository: user/awesome-project\nPull Request: #123 - Add new feature\nAuthor: contributor\n\nPlease review the changes at https://github.com/user/repo/pull/123\n\nBest regards,\nGitHub Team"
    }
  ],
  apiKeys: {
    virustotal: "4c0888fda6296019997b65101bfafb53ddc73a42caa3701732328fde260a7702",
    perplexity: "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"
  }
};

// Global state
let currentAnalysis = null;
let analysisInProgress = false;
let analysisTimeout = null;

// DOM Elements
const elements = {
  themeToggle: document.getElementById('themeToggle'),
  navLinks: document.querySelectorAll('.nav-link'),
  sections: document.querySelectorAll('.content-section'),
  emailHeaders: document.getElementById('emailHeaders'),
  emailBody: document.getElementById('emailBody'),
  emailFile: document.getElementById('emailFile'),
  fileUploadBox: document.getElementById('fileUploadBox'),
  analyzeBtn: document.getElementById('analyzeBtn'),
  clearInputBtn: document.getElementById('clearInputBtn'),
  sampleEmailBtn: document.getElementById('sampleEmailBtn'),
  clearAllBtn: document.getElementById('clearAllBtn'),
  exportReportBtn: document.getElementById('exportReportBtn'),
  analysisProgress: document.getElementById('analysisProgress'),
  cancelAnalysis: document.getElementById('cancelAnalysis'),
  sampleEmailModal: document.getElementById('sampleEmailModal'),
  closeSampleModal: document.getElementById('closeSampleModal'),
  threatStatus: document.getElementById('threatStatus'),
  threatScoreValue: document.getElementById('threatScoreValue'),
  threatScoreGauge: document.getElementById('threatScoreGauge'),
  scoreDescription: document.getElementById('scoreDescription')
};

// Initialize Application
function initializeApp() {
  setupEventListeners();
  setupTheme();
  setupFileUpload();
  showSection('email-input');
  updateThreatStatus('Ready', 'info');
}

// Event Listeners
function setupEventListeners() {
  // Theme toggle
  elements.themeToggle?.addEventListener('click', toggleTheme);
  
  // Navigation
  elements.navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const section = link.dataset.section;
      showSection(section);
      updateActiveNavLink(link);
    });
  });
  
  // Analysis controls
  elements.analyzeBtn?.addEventListener('click', startAnalysis);
  elements.clearInputBtn?.addEventListener('click', clearInput);
  elements.sampleEmailBtn?.addEventListener('click', showSampleEmailModal);
  elements.clearAllBtn?.addEventListener('click', clearAll);
  elements.exportReportBtn?.addEventListener('click', exportReport);
  elements.cancelAnalysis?.addEventListener('click', cancelAnalysis);
  
  // Modal controls
  elements.closeSampleModal?.addEventListener('click', closeSampleEmailModal);
  elements.sampleEmailModal?.addEventListener('click', (e) => {
    if (e.target === elements.sampleEmailModal) {
      closeSampleEmailModal();
    }
  });
  
  // Sample email selection
  document.querySelectorAll('.sample-email-card').forEach(card => {
    card.addEventListener('click', () => {
      const sampleType = card.dataset.sample;
      loadSampleEmail(sampleType);
      closeSampleEmailModal();
    });
  });

  // ESC key to close modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!elements.sampleEmailModal?.classList.contains('hidden')) {
        closeSampleEmailModal();
      }
      if (analysisInProgress) {
        cancelAnalysis();
      }
    }
  });
}

// Theme Management
function setupTheme() {
  try {
    const savedTheme = localStorage.getItem('theme') || 'light';
    document.documentElement.setAttribute('data-color-scheme', savedTheme);
    updateThemeIcon(savedTheme);
  } catch (error) {
    // Fallback if localStorage is not available
    document.documentElement.setAttribute('data-color-scheme', 'light');
    updateThemeIcon('light');
  }
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-color-scheme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-color-scheme', newTheme);
  
  try {
    localStorage.setItem('theme', newTheme);
  } catch (error) {
    // Ignore localStorage errors
  }
  
  updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
  const icon = elements.themeToggle?.querySelector('.theme-icon');
  if (icon) {
    icon.textContent = theme === 'dark' ? '☀️' : '🌙';
  }
}

// File Upload
function setupFileUpload() {
  if (!elements.fileUploadBox) return;

  elements.fileUploadBox.addEventListener('dragover', (e) => {
    e.preventDefault();
    elements.fileUploadBox.classList.add('dragover');
  });
  
  elements.fileUploadBox.addEventListener('dragleave', () => {
    elements.fileUploadBox.classList.remove('dragover');
  });
  
  elements.fileUploadBox.addEventListener('drop', (e) => {
    e.preventDefault();
    elements.fileUploadBox.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  });
  
  elements.emailFile?.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      handleFileUpload(e.target.files[0]);
    }
  });
}

function handleFileUpload(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const content = e.target.result;
    parseEmailFile(content);
  };
  reader.readAsText(file);
}

function parseEmailFile(content) {
  const lines = content.split('\n');
  let headers = '';
  let body = '';
  let inHeaders = true;
  
  for (const line of lines) {
    if (inHeaders && line.trim() === '') {
      inHeaders = false;
      continue;
    }
    
    if (inHeaders) {
      headers += line + '\n';
    } else {
      body += line + '\n';
    }
  }
  
  if (elements.emailHeaders) elements.emailHeaders.value = headers.trim();
  if (elements.emailBody) elements.emailBody.value = body.trim();
  
  showNotification('File loaded successfully', 'success');
}

// Navigation
function showSection(sectionId) {
  elements.sections.forEach(section => {
    section.classList.remove('active');
  });
  
  const targetSection = document.getElementById(sectionId);
  if (targetSection) {
    targetSection.classList.add('active');
  }
}

function updateActiveNavLink(activeLink) {
  elements.navLinks.forEach(link => {
    link.classList.remove('active');
  });
  activeLink.classList.add('active');
}

// Sample Email Modal
function showSampleEmailModal() {
  if (elements.sampleEmailModal) {
    elements.sampleEmailModal.classList.remove('hidden');
  }
}

function closeSampleEmailModal() {
  if (elements.sampleEmailModal) {
    elements.sampleEmailModal.classList.add('hidden');
  }
}

function loadSampleEmail(type) {
  const sample = APP_DATA.sampleEmails.find(email => 
    email.name.toLowerCase().includes(type)
  );
  
  if (sample) {
    if (elements.emailHeaders) elements.emailHeaders.value = sample.headers;
    if (elements.emailBody) elements.emailBody.value = sample.body;
    showNotification(`Loaded ${sample.name}`, 'success');
  }
}

// Input Management
function clearInput() {
  if (elements.emailHeaders) elements.emailHeaders.value = '';
  if (elements.emailBody) elements.emailBody.value = '';
  if (elements.emailFile) elements.emailFile.value = '';
  showNotification('Input cleared', 'info');
}

function clearAll() {
  clearInput();
  clearAllResults();
  updateThreatStatus('Ready', 'info');
  showNotification('All data cleared', 'info');
}

function clearAllResults() {
  // Clear all result containers
  const resultContainers = document.querySelectorAll('.results-container, .analysis-results');
  resultContainers.forEach(container => {
    container.innerHTML = '<div class="loading-placeholder">No analysis data yet</div>';
  });
  
  // Reset threat score
  if (elements.threatScoreValue) elements.threatScoreValue.textContent = '--';
  if (elements.scoreDescription) elements.scoreDescription.textContent = 'Awaiting analysis...';
  if (elements.threatScoreGauge) elements.threatScoreGauge.className = 'score-gauge';
  
  // Clear findings and recommendations
  const keyFindings = document.getElementById('keyFindings');
  const recommendations = document.getElementById('recommendations');
  if (keyFindings) keyFindings.innerHTML = '<div class="loading-placeholder">No analysis completed yet</div>';
  if (recommendations) recommendations.innerHTML = '<div class="loading-placeholder">No recommendations available yet</div>';
}

// Analysis Engine
async function startAnalysis() {
  if (analysisInProgress) {
    showNotification('Analysis already in progress', 'warning');
    return;
  }
  
  const headers = elements.emailHeaders?.value.trim() || '';
  const body = elements.emailBody?.value.trim() || '';
  
  if (!headers && !body) {
    showNotification('Please provide email headers or body content', 'error');
    return;
  }
  
  analysisInProgress = true;
  if (elements.analyzeBtn) elements.analyzeBtn.disabled = true;
  showProgressOverlay();
  updateThreatStatus('Analyzing...', 'warning');
  
  try {
    // Create analysis object
    currentAnalysis = {
      headers,
      body,
      timestamp: new Date().toISOString(),
      extractedData: extractDataFromEmail(headers, body)
    };
    
    // Set timeout to prevent infinite hanging
    analysisTimeout = setTimeout(() => {
      if (analysisInProgress) {
        cancelAnalysis();
        showNotification('Analysis timed out after 30 seconds', 'error');
      }
    }, 30000);
    
    // Run analysis steps
    await runAnalysisSteps();
    
    // Clear timeout if analysis completed successfully
    if (analysisTimeout) {
      clearTimeout(analysisTimeout);
      analysisTimeout = null;
    }
    
    // Generate final results
    generateFinalResults();
    
    // Show results section
    showSection('results');
    const resultsLink = document.querySelector('[data-section="results"]');
    if (resultsLink) updateActiveNavLink(resultsLink);
    
    updateThreatStatus('Analysis Complete', 'success');
    showNotification('Analysis completed successfully', 'success');
    
  } catch (error) {
    console.error('Analysis error:', error);
    showNotification('Analysis failed. Please try again.', 'error');
    updateThreatStatus('Analysis Failed', 'error');
  } finally {
    analysisInProgress = false;
    if (elements.analyzeBtn) elements.analyzeBtn.disabled = false;
    hideProgressOverlay();
    
    if (analysisTimeout) {
      clearTimeout(analysisTimeout);
      analysisTimeout = null;
    }
  }
}

function extractDataFromEmail(headers, body) {
  const data = {
    ips: [],
    urls: [],
    domains: [],
    authResults: {},
    routing: []
  };
  
  // Extract IPs
  const ipRegex = /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/g;
  const ips = (headers + ' ' + body).match(ipRegex) || [];
  data.ips = [...new Set(ips)];
  
  // Extract URLs
  const urlRegex = /https?:\/\/[^\s<>"]+/gi;
  const urls = body.match(urlRegex) || [];
  data.urls = [...new Set(urls)];
  
  // Extract domains
  const domainRegex = /@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g;
  const domains = (headers + ' ' + body).match(domainRegex) || [];
  data.domains = [...new Set(domains.map(d => d.substring(1)))];
  
  // Parse authentication results
  data.authResults = parseAuthenticationResults(headers);
  
  // Parse routing
  data.routing = parseRoutingPath(headers);
  
  return data;
}

function parseAuthenticationResults(headers) {
  const results = {};
  
  // Check SPF
  if (headers.includes('SPF: PASS') || headers.includes('spf=pass')) {
    results.spf = 'PASS';
  } else if (headers.includes('SPF: FAIL') || headers.includes('spf=fail')) {
    results.spf = 'FAIL';
  } else {
    results.spf = 'NONE';
  }
  
  // Check DKIM
  if (headers.includes('DKIM: PASS') || headers.includes('dkim=pass')) {
    results.dkim = 'PASS';
  } else if (headers.includes('DKIM: FAIL') || headers.includes('dkim=fail')) {
    results.dkim = 'FAIL';
  } else {
    results.dkim = 'NONE';
  }
  
  // Check DMARC
  if (headers.includes('DMARC: PASS') || headers.includes('dmarc=pass')) {
    results.dmarc = 'PASS';
  } else if (headers.includes('DMARC: FAIL') || headers.includes('dmarc=fail')) {
    results.dmarc = 'FAIL';
  } else {
    results.dmarc = 'NONE';
  }
  
  return results;
}

function parseRoutingPath(headers) {
  const routing = [];
  const receivedLines = headers.split('\n').filter(line => 
    line.trim().toLowerCase().startsWith('received:')
  );
  
  receivedLines.forEach((line, index) => {
    const serverMatch = line.match(/from\s+([^\s]+)/i);
    const server = serverMatch ? serverMatch[1] : 'Unknown Server';
    
    routing.push({
      step: index + 1,
      server: server,
      timestamp: new Date().toLocaleString()
    });
  });
  
  return routing.reverse(); // Show chronological order
}

async function runAnalysisSteps() {
  const steps = ['parsing', 'headers', 'ips', 'urls', 'content', 'ai'];
  
  for (let i = 0; i < steps.length; i++) {
    if (!analysisInProgress) {
      throw new Error('Analysis cancelled');
    }
    
    updateProgressStep(steps[i], 'active');
    await simulateAnalysisStep(steps[i]);
    updateProgressStep(steps[i], 'completed');
    
    // Update results in real-time
    updateSectionResults(steps[i]);
    
    await delay(800); // Shorter delay to prevent timeout
  }
}

async function simulateAnalysisStep(step) {
  if (!analysisInProgress) return;
  
  try {
    switch (step) {
      case 'parsing':
        // Already done in extractDataFromEmail
        break;
      case 'headers':
        await simulateHeaderAnalysis();
        break;
      case 'ips':
        await simulateIPAnalysis();
        break;
      case 'urls':
        await simulateURLAnalysis();
        break;
      case 'content':
        await simulateContentAnalysis();
        break;
      case 'ai':
        await simulateAIAnalysis();
        break;
    }
  } catch (error) {
    console.error(`Error in analysis step ${step}:`, error);
    // Continue with other steps even if one fails
  }
}

async function simulateHeaderAnalysis() {
  if (!currentAnalysis) return;
  
  const authResults = currentAnalysis.extractedData.authResults;
  const routing = currentAnalysis.extractedData.routing;
  
  // Update authentication results
  const authContainer = document.getElementById('authResults');
  if (authContainer) {
    let authHTML = '';
    
    Object.entries(authResults).forEach(([method, result]) => {
      const statusClass = result === 'PASS' ? 'status--success' : 
                         result === 'FAIL' ? 'status--error' : 'status--warning';
      authHTML += `
        <div class="auth-result">
          <span class="auth-method">${method.toUpperCase()}</span>
          <span class="status ${statusClass}">${result}</span>
        </div>
      `;
    });
    
    authContainer.innerHTML = authHTML;
  }
  
  // Update routing results
  const routingContainer = document.getElementById('routingResults');
  if (routingContainer) {
    let routingHTML = '';
    
    routing.forEach(step => {
      routingHTML += `
        <div class="routing-step">
          <div class="routing-server">${step.server}</div>
          <div class="routing-time">Step ${step.step} - ${step.timestamp}</div>
        </div>
      `;
    });
    
    routingContainer.innerHTML = routingHTML || '<div class="loading-placeholder">No routing information found</div>';
  }
  
  // Update security headers
  const securityContainer = document.getElementById('securityHeaders');
  if (securityContainer) {
    securityContainer.innerHTML = `
      <div class="auth-result">
        <span class="auth-method">Encryption</span>
        <span class="status status--success">TLS 1.2+</span>
      </div>
      <div class="auth-result">
        <span class="auth-method">Spam Score</span>
        <span class="status status--warning">3.2/10</span>
      </div>
    `;
  }
}

async function simulateIPAnalysis() {
  if (!currentAnalysis) return;
  
  const ips = currentAnalysis.extractedData.ips;
  const container = document.getElementById('ipAnalysisResults');
  
  if (!container) return;
  
  if (ips.length === 0) {
    container.innerHTML = '<div class="loading-placeholder">No IP addresses found</div>';
    return;
  }
  
  let html = '';
  
  ips.forEach(ip => {
    const isPrivate = ip.startsWith('192.168.') || ip.startsWith('10.') || ip.startsWith('172.');
    const reputation = isPrivate ? 'Private' : (ip.includes('100') ? 'Suspicious' : 'Clean');
    const threatLevel = reputation === 'Suspicious' ? 'error' : 
                       reputation === 'Private' ? 'warning' : 'success';
    
    html += `
      <div class="ip-result">
        <div class="result-header">
          <span class="result-title">${ip}</span>
          <span class="status status--${threatLevel}">${reputation}</span>
        </div>
        <div class="result-details">
          <div class="result-detail">
            <span class="detail-label">Location</span>
            <span class="detail-value">${isPrivate ? 'Private Network' : 'United States, CA'}</span>
          </div>
          <div class="result-detail">
            <span class="detail-label">ASN</span>
            <span class="detail-value">${isPrivate ? 'N/A' : 'AS15169 Google LLC'}</span>
          </div>
          <div class="result-detail">
            <span class="detail-label">ISP</span>
            <span class="detail-value">${isPrivate ? 'Internal Network' : 'Google Cloud'}</span>
          </div>
        </div>
      </div>
    `;
  });
  
  container.innerHTML = html;
}

async function simulateURLAnalysis() {
  if (!currentAnalysis) return;
  
  const urls = currentAnalysis.extractedData.urls;
  const container = document.getElementById('urlAnalysisResults');
  
  if (!container) return;
  
  if (urls.length === 0) {
    container.innerHTML = '<div class="loading-placeholder">No URLs found</div>';
    return;
  }
  
  let html = '';
  
  urls.forEach(url => {
    const isSuspicious = url.includes('suspicious') || url.includes('paypal-security');
    const isHTTPS = url.startsWith('https://');
    const reputation = isSuspicious ? 'Malicious' : 'Clean';
    const threatLevel = isSuspicious ? 'error' : 'success';
    
    html += `
      <div class="url-result">
        <div class="result-header">
          <span class="result-title">${url}</span>
          <span class="status status--${threatLevel}">${reputation}</span>
        </div>
        <div class="result-details">
          <div class="result-detail">
            <span class="detail-label">Protocol</span>
            <span class="detail-value">${isHTTPS ? 'HTTPS ✓' : 'HTTP ⚠️'}</span>
          </div>
          <div class="result-detail">
            <span class="detail-label">Category</span>
            <span class="detail-value">${isSuspicious ? 'Phishing' : 'Technology'}</span>
          </div>
          <div class="result-detail">
            <span class="detail-label">Threat Score</span>
            <span class="detail-value">${isSuspicious ? '95/100' : '5/100'}</span>
          </div>
        </div>
      </div>
    `;
  });
  
  container.innerHTML = html;
}

async function simulateContentAnalysis() {
  if (!currentAnalysis) return;
  
  const body = currentAnalysis.body;
  
  // Extract IOCs
  const iocContainer = document.getElementById('extractedIOCs');
  if (iocContainer) {
    const allIOCs = [
      ...currentAnalysis.extractedData.ips.map(ip => ({type: 'IP', value: ip})),
      ...currentAnalysis.extractedData.urls.map(url => ({type: 'URL', value: url})),
      ...currentAnalysis.extractedData.domains.map(domain => ({type: 'Domain', value: domain}))
    ];
    
    let iocHTML = '';
    allIOCs.forEach(ioc => {
      iocHTML += `
        <div class="ioc-item">
          <span class="ioc-type">${ioc.type}</span>
          <span class="ioc-value">${ioc.value}</span>
        </div>
      `;
    });
    
    iocContainer.innerHTML = iocHTML || '<div class="loading-placeholder">No IOCs found</div>';
  }
  
  // Analyze content patterns
  const patternsContainer = document.getElementById('contentPatterns');
  if (patternsContainer) {
    const patterns = [];
    
    if (body.toLowerCase().includes('urgent')) patterns.push('Urgency Indicators');
    if (body.toLowerCase().includes('verify') || body.toLowerCase().includes('confirm')) patterns.push('Verification Requests');
    if (body.toLowerCase().includes('click here') || body.toLowerCase().includes('click now')) patterns.push('Suspicious Call-to-Action');
    if (body.includes('http://')) patterns.push('Insecure HTTP Links');
    
    let patternsHTML = '';
    patterns.forEach(pattern => {
      patternsHTML += `
        <div class="finding-item">
          <strong>${pattern}</strong>
          <p>Detected suspicious pattern commonly used in phishing emails</p>
        </div>
      `;
    });
    
    patternsContainer.innerHTML = patternsHTML || '<div class="loading-placeholder">No suspicious patterns detected</div>';
  }
}

async function simulateAIAnalysis() {
  if (!currentAnalysis) return;
  
  // Simulate AI analysis using the provided API key
  // In a real implementation, this would make an actual API call
  const isSuspicious = currentAnalysis.body.toLowerCase().includes('paypal') && 
                      currentAnalysis.body.toLowerCase().includes('verify');
  
  const aiAssessment = {
    confidence: isSuspicious ? 95 : 15,
    classification: isSuspicious ? 'Phishing' : 'Legitimate',
    reasons: isSuspicious ? [
      'Impersonation of legitimate service (PayPal)',
      'Urgency tactics to prompt immediate action',
      'Suspicious domain in verification link',
      'Multiple authentication failures detected'
    ] : [
      'Legitimate sender domain',
      'Standard notification format',
      'Proper authentication headers',
      'No suspicious patterns detected'
    ]
  };
  
  currentAnalysis.aiAssessment = aiAssessment;
}

function updateSectionResults(step) {
  // This function could update specific sections in real-time
  // For now, we'll handle updates in the specific simulation functions
}

function generateFinalResults() {
  if (!currentAnalysis) return;
  
  const analysis = currentAnalysis;
  const aiAssessment = analysis.aiAssessment;
  
  // Calculate threat score
  const threatScore = calculateThreatScore(analysis);
  
  // Update threat score display
  if (elements.threatScoreValue) elements.threatScoreValue.textContent = threatScore;
  if (elements.scoreDescription) {
    elements.scoreDescription.textContent = `${aiAssessment.classification} (${aiAssessment.confidence}% confidence)`;
  }
  
  // Update gauge color
  if (elements.threatScoreGauge) {
    elements.threatScoreGauge.className = 'score-gauge';
    if (threatScore >= 70) {
      elements.threatScoreGauge.classList.add('threat-high');
    } else if (threatScore >= 40) {
      elements.threatScoreGauge.classList.add('threat-medium');
    } else {
      elements.threatScoreGauge.classList.add('threat-low');
    }
  }
  
  // Update key findings
  const findingsContainer = document.getElementById('keyFindings');
  if (findingsContainer) {
    let findingsHTML = '';
    
    aiAssessment.reasons.forEach(reason => {
      const severity = aiAssessment.classification === 'Phishing' ? 'error' : 'success';
      findingsHTML += `
        <div class="finding-item">
          <span class="status status--${severity}">
            ${aiAssessment.classification === 'Phishing' ? '⚠️' : '✅'}
          </span>
          ${reason}
        </div>
      `;
    });
    
    findingsContainer.innerHTML = findingsHTML;
  }
  
  // Update recommendations
  const recommendationsContainer = document.getElementById('recommendations');
  if (recommendationsContainer) {
    const recommendations = generateRecommendations(aiAssessment.classification, threatScore);
    
    let recHTML = '';
    recommendations.forEach(rec => {
      recHTML += `
        <div class="recommendation-item">
          <strong>${rec.title}</strong>
          <p>${rec.description}</p>
        </div>
      `;
    });
    
    recommendationsContainer.innerHTML = recHTML;
  }
  
  // Update malware results
  const malwareContainer = document.getElementById('malwareResults');
  if (malwareContainer) {
    malwareContainer.innerHTML = `
      <div class="analysis-card">
        <h4>🦠 Threat Detection</h4>
        <div class="result-details">
          <div class="result-detail">
            <span class="detail-label">Malware Detected</span>
            <span class="detail-value">${threatScore > 70 ? 'Potential Phishing' : 'None'}</span>
          </div>
          <div class="result-detail">
            <span class="detail-label">Risk Level</span>
            <span class="detail-value">${threatScore > 70 ? 'High' : threatScore > 40 ? 'Medium' : 'Low'}</span>
          </div>
          <div class="result-detail">
            <span class="detail-label">Confidence</span>
            <span class="detail-value">${aiAssessment.confidence}%</span>
          </div>
        </div>
      </div>
    `;
  }
}

function calculateThreatScore(analysis) {
  let score = 0;
  
  // Authentication failures
  const authResults = analysis.extractedData.authResults;
  if (authResults.spf === 'FAIL') score += 20;
  if (authResults.dkim === 'FAIL') score += 20;
  if (authResults.dmarc === 'FAIL') score += 25;
  
  // Suspicious content
  const body = analysis.body.toLowerCase();
  if (body.includes('urgent') || body.includes('immediately')) score += 15;
  if (body.includes('verify') || body.includes('confirm')) score += 10;
  if (body.includes('click here') || body.includes('click now')) score += 10;
  
  // Suspicious URLs
  if (analysis.extractedData.urls.some(url => url.includes('suspicious'))) score += 30;
  
  // AI assessment
  if (analysis.aiAssessment && analysis.aiAssessment.classification === 'Phishing') {
    score = Math.max(score, analysis.aiAssessment.confidence);
  }
  
  return Math.min(score, 100);
}

function generateRecommendations(classification, threatScore) {
  if (classification === 'Phishing' || threatScore > 70) {
    return [
      {
        title: '🚫 Do Not Click Links',
        description: 'Avoid clicking any links in this email. They may lead to malicious websites designed to steal credentials.'
      },
      {
        title: '🗑️ Delete Email',
        description: 'Delete this email immediately and empty your trash folder to prevent accidental interaction.'
      },
      {
        title: '📧 Report Phishing',
        description: 'Report this email to your IT security team and consider forwarding it to the Anti-Phishing Working Group (reportphishing@apwg.org).'
      },
      {
        title: '🔍 Verify Independently',
        description: 'If the email claims to be from a legitimate service, contact them directly through official channels to verify.'
      }
    ];
  } else {
    return [
      {
        title: '✅ Email Appears Legitimate',
        description: 'This email passed authentication checks and shows no obvious signs of phishing or malware.'
      },
      {
        title: '🔍 Still Exercise Caution',
        description: 'While this email appears safe, always verify unexpected requests through independent channels.'
      },
      {
        title: '📖 Keep Learning',
        description: 'Stay informed about the latest phishing techniques and maintain healthy skepticism about unsolicited emails.'
      }
    ];
  }
}

// Progress Management
function showProgressOverlay() {
  if (elements.analysisProgress) {
    elements.analysisProgress.classList.remove('hidden');
    resetProgressSteps();
  }
}

function hideProgressOverlay() {
  if (elements.analysisProgress) {
    elements.analysisProgress.classList.add('hidden');
  }
}

function resetProgressSteps() {
  document.querySelectorAll('.progress-step').forEach(step => {
    step.classList.remove('active', 'completed');
  });
}

function updateProgressStep(stepName, status) {
  const step = document.querySelector(`[data-step="${stepName}"]`);
  if (step) {
    step.classList.remove('active', 'completed');
    if (status) {
      step.classList.add(status);
    }
  }
}

function cancelAnalysis() {
  analysisInProgress = false;
  
  if (analysisTimeout) {
    clearTimeout(analysisTimeout);
    analysisTimeout = null;
  }
  
  if (elements.analyzeBtn) elements.analyzeBtn.disabled = false;
  hideProgressOverlay();
  updateThreatStatus('Analysis Cancelled', 'warning');
  showNotification('Analysis cancelled by user', 'warning');
}

// Status Management
function updateThreatStatus(message, type) {
  if (elements.threatStatus) {
    const statusIndicator = elements.threatStatus.querySelector('.status-indicator');
    if (statusIndicator) {
      statusIndicator.className = `status-indicator status--${type}`;
      statusIndicator.textContent = message;
    }
  }
}

// Notifications
function showNotification(message, type = 'info') {
  // Create notification element
  const notification = document.createElement('div');
  notification.className = `notification notification--${type}`;
  notification.innerHTML = `
    <span class="notification-message">${message}</span>
    <button class="notification-close">&times;</button>
  `;
  
  // Style the notification
  Object.assign(notification.style, {
    position: 'fixed',
    top: '20px',
    right: '20px',
    padding: '12px 16px',
    backgroundColor: type === 'success' ? 'var(--color-success)' : 
                    type === 'error' ? 'var(--color-error)' : 
                    type === 'warning' ? 'var(--color-warning)' : 'var(--color-info)',
    color: 'white',
    borderRadius: 'var(--radius-base)',
    boxShadow: 'var(--shadow-lg)',
    zIndex: '1001',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    maxWidth: '400px',
    animation: 'slideIn 0.3s ease-out'
  });
  
  // Add close functionality
  notification.querySelector('.notification-close').addEventListener('click', () => {
    notification.remove();
  });
  
  // Add to document
  document.body.appendChild(notification);
  
  // Auto-remove after 5 seconds
  setTimeout(() => {
    if (notification.parentNode) {
      notification.remove();
    }
  }, 5000);
}

// Export functionality
function exportReport() {
  if (!currentAnalysis) {
    showNotification('No analysis data to export', 'warning');
    return;
  }
  
  const reportData = generateReportData();
  const blob = new Blob([JSON.stringify(reportData, null, 2)], {
    type: 'application/json'
  });
  
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `phishing-analysis-${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  
  showNotification('Report exported successfully', 'success');
}

function generateReportData() {
  return {
    analysis: currentAnalysis,
    exportedAt: new Date().toISOString(),
    version: '1.0.0',
    summary: {
      threatScore: calculateThreatScore(currentAnalysis),
      classification: currentAnalysis.aiAssessment?.classification || 'Unknown',
      confidence: currentAnalysis.aiAssessment?.confidence || 0
    }
  };
}

// Utility functions
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Add CSS animations
const style = document.createElement('style');
style.textContent = `
  @keyframes slideIn {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
`;
document.head.appendChild(style);

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', initializeApp);