const STORAGE_KEY = "ogl-campaign-studio-brief-v3";
const TEMPLATE_KEY = "ogl-campaign-studio-template-v1";

const state = {
  brief: null,
  sampleBrief: null,
  aiEnabled: false,
  model: null,
  visionModel: null,
  provider: null,
  uploadedAssets: [],
  previewDevice: "desktop",
  pageTemplate: "template1",
  assetData: new Map(),
  sourceInputPristine: true,
  exampleSourceActive: false,
  exampleSourceText: ""
};

const elements = {
  stageLinks: [...document.querySelectorAll("[data-stage]")],
  stages: [document.querySelector("#stage1"), document.querySelector("#stage2")],
  productForm: document.querySelector("#productForm"),
  productName: document.querySelector("#productName"),
  category: document.querySelector("#category"),
  audience: document.querySelector("#audience"),
  trafficSource: document.querySelector("#trafficSource"),
  primaryAction: document.querySelector("#primaryAction"),
  offer: document.querySelector("#offer"),
  purchaseUrl: document.querySelector("#purchaseUrl"),
  productUrl: document.querySelector("#productUrl"),
  evidence: document.querySelector("#evidence"),
  assetUpload: document.querySelector("#assetUpload"),
  assetRow: document.querySelector("#assetRow"),
  analyzeButton: document.querySelector("#analyzeButton"),
  formMessage: document.querySelector("#formMessage"),
  connectionStatus: document.querySelector("#connectionStatus"),
  centralPromise: document.querySelector("#centralPromise"),
  positioning: document.querySelector("#positioning"),
  sellingPoints: document.querySelector("#sellingPoints"),
  sellingPointCount: document.querySelector("#sellingPointCount"),
  claimGuardrails: document.querySelector("#claimGuardrails"),
  toggleClaimsButton: document.querySelector("#toggleClaimsButton"),
  sellingPointTemplate: document.querySelector("#sellingPointTemplate"),
  continueButton: document.querySelector("#continueButton"),
  backButton: document.querySelector("#backButton"),
  resetButton: document.querySelector("#resetButton"),
  downloadBriefButton: document.querySelector("#downloadBriefButton"),
  heroEyebrow: document.querySelector("#heroEyebrow"),
  heroHeadline: document.querySelector("#heroHeadline"),
  heroSubhead: document.querySelector("#heroSubhead"),
  heroCta: document.querySelector("#heroCta"),
  refreshPreviewButton: document.querySelector("#refreshPreviewButton"),
  publishChecks: document.querySelector("#publishChecks"),
  templateButtons: [...document.querySelectorAll("[data-template]")],
  templateName: document.querySelector("#templateName"),
  deviceButtons: [...document.querySelectorAll("[data-device]")],
  deviceFrame: document.querySelector("#deviceFrame"),
  previewLabel: document.querySelector("#previewLabel"),
  pagePreview: document.querySelector("#pagePreview"),
  exportHtmlButton: document.querySelector("#exportHtmlButton")
};

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function safeUrl(value, fallback = "#details") {
  if (!value) return fallback;
  try {
    const parsed = new URL(value, window.location.origin);
    if (["http:", "https:"].includes(parsed.protocol)) return parsed.href;
  } catch {
    return fallback;
  }
  return fallback;
}

function extractSourceUrls(value = "") {
  const matches = String(value).match(/https?:\/\/[^\s<>"']+/gi) || [];
  const urls = matches.map((match) => match.replace(/[),.;!?]+$/, "")).filter((match) => {
    try {
      return ["http:", "https:"].includes(new URL(match).protocol);
    } catch {
      return false;
    }
  });
  return [...new Set(urls)].slice(0, 3);
}

function copyWithoutUrls(value = "") {
  return String(value).replace(/https?:\/\/[^\s<>"']+/gi, " ").replace(/\s+/g, " ").trim();
}

function slugify(value) {
  return String(value || "ogl-campaign")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "ogl-campaign";
}

function saveBrief() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.brief));
  } catch {
    // The editor remains usable when browser storage is unavailable.
  }
}

function saveTemplate() {
  try {
    localStorage.setItem(TEMPLATE_KEY, state.pageTemplate);
  } catch {
    // Template selection remains usable when browser storage is unavailable.
  }
}

function syncTemplateControls() {
  const names = {
    template1: "模板 1 · Editorial",
    template2: "模板 2 · Workwear",
    template3: "模板 3 · Garden",
    template4: "模板 4 · Motion",
    template5: "模板 5 · Proof"
  };
  elements.templateName.textContent = names[state.pageTemplate] || names.template1;
  elements.templateButtons.forEach((button) => {
    const active = button.dataset.template === state.pageTemplate;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-checked", String(active));
  });
}

function setMessage(message, isError = false) {
  elements.formMessage.textContent = message;
  elements.formMessage.classList.toggle("is-error", isError);
}

function showStage(stageNumber) {
  if (stageNumber === 2 && (state.brief.selling_points?.length || 0) < 3) {
    setMessage("请先生成并审核至少 3 个卖点，再进入专题页预览。", true);
    return;
  }
  elements.stages.forEach((stage, index) => {
    const active = index === stageNumber - 1;
    stage.hidden = !active;
    stage.classList.toggle("is-active", active);
  });

  elements.stageLinks.forEach((link) => {
    const active = Number(link.dataset.stage) === stageNumber;
    link.classList.toggle("is-active", active);
    if (active) link.setAttribute("aria-current", "step");
    else link.removeAttribute("aria-current");
  });

  if (stageNumber === 2) {
    syncBuilderFields();
    renderPreview();
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

function syncFormFromBrief() {
  const { campaign, product } = state.brief;
  elements.productName.value = product.name || "";
  elements.category.value = product.category || "";
  elements.audience.value = campaign.audience || "";
  elements.trafficSource.value = campaign.traffic_source || "Paid social";
  elements.primaryAction.value = campaign.primary_action || "";
  elements.offer.value = product.offer || product.price || "";
  elements.purchaseUrl.value = product.purchase_url || "";
  elements.evidence.value = product.facts.join("\n");
}

function setExampleSourceActive(active) {
  state.exampleSourceActive = active;
  state.exampleSourceText = active ? elements.evidence.value : "";
  elements.evidence.classList.toggle("is-example", active);
}

function isExampleBrief(brief) {
  return brief?.product?.name === state.sampleBrief?.product?.name
    && JSON.stringify(brief?.product?.facts || []) === JSON.stringify(state.sampleBrief?.product?.facts || []);
}

function insertedSourceText(value, baseline) {
  let prefix = 0;
  while (prefix < value.length && prefix < baseline.length && value[prefix] === baseline[prefix]) prefix += 1;

  let suffix = 0;
  while (
    suffix < value.length - prefix
    && suffix < baseline.length - prefix
    && value[value.length - 1 - suffix] === baseline[baseline.length - 1 - suffix]
  ) suffix += 1;

  return value.slice(prefix, value.length - suffix);
}

function syncBriefFromForm() {
  const { campaign, product } = state.brief;
  product.name = elements.productName.value.trim() || null;
  product.category = elements.category.value.trim() || null;
  product.offer = elements.offer.value.trim() || null;
  product.purchase_url = elements.purchaseUrl.value.trim() || null;
  product.facts = elements.evidence.value.split("\n").map((fact) => fact.trim()).filter(Boolean);
  campaign.audience = elements.audience.value.trim() || null;
  campaign.traffic_source = elements.trafficSource.value || null;
  campaign.primary_action = elements.primaryAction.value.trim() || null;
}

function renderSellingPoints() {
  elements.sellingPoints.replaceChildren();
  const points = state.brief.selling_points || [];
  elements.sellingPointCount.textContent = `${points.length} points`;

  if (!points.length) {
    elements.sellingPoints.innerHTML = '<div class="empty-output">添加任一资料来源并生成后，Campaign Brief 会显示在这里。</div>';
    return;
  }

  points.forEach((point, index) => {
    const fragment = elements.sellingPointTemplate.content.cloneNode(true);
    const article = fragment.querySelector(".selling-point");
    const headline = fragment.querySelector(".point-headline");
    const body = fragment.querySelector(".point-body");

    fragment.querySelector(".point-rank").textContent = String(index + 1).padStart(2, "0");
    fragment.querySelector(".point-pillar").textContent = point.pillar;
    fragment.querySelector(".point-confidence").textContent = point.confidence;
    headline.value = point.headline;
    body.value = point.body;
    fragment.querySelector(".point-proof").textContent = point.proof_line;
    article.dataset.pointId = point.id;

    headline.addEventListener("input", () => {
      point.headline = headline.value;
      saveBrief();
    });
    body.addEventListener("input", () => {
      point.body = body.value;
      saveBrief();
    });

    elements.sellingPoints.append(fragment);
  });
}

function renderGuardrails() {
  const groups = [
    ["Verified", state.brief.claim_guardrails.verified_claims, "verified"],
    ["Restricted", state.brief.claim_guardrails.restricted_claims, "restricted"],
    ["Missing evidence", state.brief.claim_guardrails.missing_evidence, "missing"]
  ];

  elements.claimGuardrails.innerHTML = groups.map(([label, items, className]) => `
    <div class="guardrail-group ${className}">
      <h4>${escapeHtml(label)}</h4>
      <ul>${(items || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("") || "<li>None supplied</li>"}</ul>
    </div>
  `).join("");
}

function renderBrief() {
  elements.centralPromise.value = state.brief.strategy.central_promise || "";
  elements.positioning.value = state.brief.strategy.one_sentence_positioning || "";
  renderSellingPoints();
  renderGuardrails();
  renderAssets();
  renderPublishChecks();
  const pageReady = (state.brief.selling_points?.length || 0) >= 3;
  elements.continueButton.disabled = !pageReady;
  const pageStageLink = elements.stageLinks.find((link) => Number(link.dataset.stage) === 2);
  if (pageStageLink) pageStageLink.disabled = !pageReady;
}

function syncBuilderFields() {
  const hero = state.brief.copy.hero;
  elements.heroEyebrow.value = hero.eyebrow || "";
  elements.heroHeadline.value = hero.headline || state.brief.product.name || "";
  elements.heroSubhead.value = hero.subhead || "";
  elements.heroCta.value = hero.primary_cta || state.brief.campaign.primary_action || "Explore the details";
}

function syncBriefFromBuilder() {
  const hero = state.brief.copy.hero;
  hero.eyebrow = elements.heroEyebrow.value.trim() || null;
  hero.headline = elements.heroHeadline.value.trim() || state.brief.product.name;
  hero.subhead = elements.heroSubhead.value.trim() || null;
  hero.primary_cta = elements.heroCta.value.trim() || "Explore the details";
  saveBrief();
}

function renderAssets() {
  elements.assetRow.querySelectorAll(".asset-thumb").forEach((item) => item.remove());
  const uploadLabel = elements.assetRow.querySelector(".asset-upload");
  const assets = state.uploadedAssets.map((asset, index) => ({ ...asset, source: "upload", index }));

  assets.forEach((asset) => {
    const figure = document.createElement("figure");
    figure.className = "asset-thumb";
    const isVideo = (asset.kind || asset.type) === "video";
    const media = document.createElement(isVideo ? "video" : "img");
    media.src = asset.previewUrl || asset.dataUrl;
    if (isVideo) {
      media.muted = true;
      media.playsInline = true;
      media.preload = "metadata";
      media.poster = asset.dataUrl;
      const kind = document.createElement("em");
      kind.className = "asset-kind";
      kind.textContent = "VIDEO";
      figure.append(kind);
    } else {
      media.alt = asset.subject;
    }
    const removeButton = document.createElement("button");
    removeButton.className = "asset-remove";
    removeButton.type = "button";
    removeButton.title = `移除 ${asset.subject}`;
    removeButton.setAttribute("aria-label", `移除 ${asset.subject}`);
    removeButton.textContent = "×";
    removeButton.addEventListener("click", () => {
      if (asset.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(asset.previewUrl);
      state.uploadedAssets.splice(asset.index, 1);
      saveBrief();
      renderAssets();
      renderPublishChecks();
      setMessage("附件已从当前项目移除。", false);
    });
    figure.prepend(media);
    figure.append(removeButton);
    elements.assetRow.insertBefore(figure, uploadLabel);
  });
}

function renderPublishChecks() {
  const brief = state.brief;
  const checks = [
    { label: "Hero 使用产品名作为 H1", warning: brief.copy.hero.headline !== brief.product.name },
    { label: `${brief.selling_points.length} 个卖点包含 proof line`, warning: brief.selling_points.length < 3 || brief.selling_points.some((point) => !point.proof_line) },
    { label: "已提供可用产品图片", warning: !brief.product.assets.length && !state.uploadedAssets.some((asset) => asset.kind !== "video") },
    { label: brief.product.purchase_url ? "购买链接已提供" : "购买链接缺失，CTA 将停留在页面内", warning: !brief.product.purchase_url },
    { label: "未添加虚构评价或限时紧迫感", warning: Boolean(brief.copy.social_proof?.length) }
  ];

  elements.publishChecks.innerHTML = checks.map((check) => `
    <li class="${check.warning ? "is-warning" : ""}">${escapeHtml(check.label)}</li>
  `).join("");
}

function createEmptyBrief() {
  const brief = clone(state.sampleBrief);
  brief.campaign = {
    name: null,
    page_goal: "Turn supplied product evidence into an OGL campaign landing page.",
    traffic_source: "Paid social",
    awareness_stage: "Product aware",
    primary_action: "Explore the details",
    audience: null
  };
  brief.product = {
    name: null,
    category: null,
    price: null,
    offer: null,
    purchase_url: null,
    facts: [],
    assets: []
  };
  brief.strategy = {
    audience_tension: null,
    desired_outcome: null,
    one_sentence_positioning: null,
    central_promise: null,
    reason_to_believe: null,
    primary_objection: null
  };
  brief.selling_points = [];
  brief.copy = {
    announcement_bar: null,
    hero: {
      eyebrow: "OGL",
      headline: null,
      subhead: null,
      primary_cta: "Explore the details",
      secondary_cta: null
    },
    hero_alternatives: [],
    section_intro: { headline: null, body: null },
    benefit_sections: [],
    sensory_proof: { headline: null, body: null, proof_points: [] },
    versatility: { headline: null, body: null, scenarios: [] },
    social_proof: [],
    offer: { headline: null, body: null, cta: "Explore the details" },
    trust: [],
    faq: [],
    seo: {
      title: null,
      description: null
    }
  };
  brief.visual_direction = {
    hero_asset: null,
    hero_brief: null,
    supporting_assets: [],
    required_shots: ["Authorized product photography"]
  };
  brief.claim_guardrails = {
    verified_claims: [],
    restricted_claims: [
      "Treat supplied claims as user-asserted until OGL completes brand review.",
      "Do not add sustainability, medical, quantified performance, certification, review, discount, shipping, or return claims without exact source evidence."
    ],
    missing_evidence: ["North American selling points have not been generated from the supplied sources."]
  };
  return brief;
}

function beginNewSourceInput(evidenceValue = null) {
  if (!state.sourceInputPristine) return;
  const nextEvidence = evidenceValue ?? (state.exampleSourceActive ? "" : elements.evidence.value);
  state.brief = createEmptyBrief();
  state.uploadedAssets.forEach((asset) => {
    if (asset.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(asset.previewUrl);
  });
  state.uploadedAssets = [];
  state.assetData.clear();
  syncFormFromBrief();
  elements.productUrl.value = "";
  elements.evidence.value = nextEvidence;
  state.sourceInputPristine = false;
  setExampleSourceActive(false);
  renderBrief();
  syncBuilderFields();
  saveBrief();
  setMessage("已开始新的分析，上一项目的产品信息和素材不会混入本次结果。", false);
}

function buildAnalysisInput() {
  syncBriefFromForm();
  const sourceUrls = extractSourceUrls(elements.evidence.value);
  elements.productUrl.value = sourceUrls[0] || "";
  return {
    brand: "OGL",
    locale: "en-US",
    campaign: {
      audience: state.brief.campaign.audience,
      traffic_source: state.brief.campaign.traffic_source,
      primary_action: state.brief.campaign.primary_action
    },
    product: {
      name: state.brief.product.name,
      category: state.brief.product.category,
      offer: state.brief.product.offer,
      purchase_url: state.brief.product.purchase_url
    },
    source_url: sourceUrls[0] || null,
    source_urls: sourceUrls,
    evidence: elements.evidence.value.trim() || null,
    source_images: state.uploadedAssets.map((asset) => ({
      filename: asset.kind === "video" ? `${asset.subject} · extracted video frame` : asset.subject,
      data_url: asset.dataUrl
    })),
    authorized_assets: [
      ...state.brief.product.assets.map(({ path, subject, orientation, crop_notes }) => ({ path, subject, orientation, crop_notes })),
      ...state.uploadedAssets.map((asset, index) => ({
        path: `browser-upload://${asset.kind === "video" ? "video" : "image"}-${index + 1}`,
        subject: asset.subject,
        orientation: "unknown",
        crop_notes: asset.kind === "video"
          ? "User-uploaded authorized product video; a representative frame was supplied for analysis"
          : "User-uploaded authorized product image"
      }))
    ]
  };
}

function activeSourceLabels() {
  const sourceUrls = extractSourceUrls(elements.evidence.value);
  const suppliedCopy = copyWithoutUrls(elements.evidence.value);
  const imageCount = state.uploadedAssets.filter((asset) => asset.kind !== "video").length;
  const videoCount = state.uploadedAssets.filter((asset) => asset.kind === "video").length;
  return [
    sourceUrls.length && `${sourceUrls.length} 个商品链接`,
    suppliedCopy && "产品文案",
    imageCount && `${imageCount} 张图片`,
    videoCount && `${videoCount} 个视频`
  ].filter(Boolean);
}

async function handleAnalyze(event) {
  event.preventDefault();
  if (!elements.productForm.reportValidity()) return;

  const sources = activeSourceLabels();
  if (!sources.length) {
    setMessage("请至少输入产品文案或商品链接，或添加图片 / 视频附件。", true);
    elements.evidence.focus();
    return;
  }

  if (!state.aiEnabled) {
    syncBriefFromForm();
    saveBrief();
    renderBrief();
    setMessage("AI 尚未连接。请在 .env 中填写 XJJUHE_API_KEY，配置方法见 API_CONFIG.md。", true);
    return;
  }

  const originalAssets = clone(state.brief.product.assets);
  elements.analyzeButton.disabled = true;
  elements.analyzeButton.firstElementChild.textContent = "正在分析…";
  const selectedModel = state.uploadedAssets.length ? state.visionModel : state.model;
  setMessage(`正在使用 ${selectedModel} 分析${sources.join("、")}并生成 en-US brief。`);

  try {
    const response = await fetch("./api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildAnalysisInput())
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Analysis failed.");
    state.brief = data.brief;

    const linkedAssets = Array.isArray(data.linkedAssets)
      ? data.linkedAssets.filter((asset) => asset?.path?.startsWith("/api/product-image?"))
      : [];
    const mergedAssets = [...originalAssets, ...linkedAssets].filter((asset, index, assets) => (
      asset?.path && assets.findIndex((candidate) => candidate.path === asset.path) === index
    ));
    state.brief.product.assets = mergedAssets;
    state.brief.visual_direction.hero_asset = mergedAssets[0]?.path || null;
    state.brief.visual_direction.supporting_assets = mergedAssets.slice(1).map((asset) => asset.path);

    state.sourceInputPristine = true;
    renderBrief();
    syncBuilderFields();
    saveBrief();
    const imageStatus = linkedAssets.length
      ? `专题页已接入 ${linkedAssets.length} 张商品图。`
      : "商品页未识别到可用图片，可通过附件补充。";
    setMessage(`卖点 brief 已由 ${data.model || selectedModel} 生成。${imageStatus}请审核消费者文案和 claim guardrails。`, false);
  } catch (error) {
    setMessage(error.message || "生成失败，请稍后重试。", true);
  } finally {
    elements.analyzeButton.disabled = false;
    elements.analyzeButton.firstElementChild.textContent = "生成北美卖点";
  }
}

function getRenderableBrief(useEmbeddedAssets = false) {
  const brief = clone(state.brief);
  const assetMap = state.assetData;

  if (useEmbeddedAssets) {
    brief.product.assets.forEach((asset) => {
      asset.path = assetMap.get(asset.path) || asset.path;
    });
    brief.visual_direction.hero_asset = assetMap.get(brief.visual_direction.hero_asset) || brief.visual_direction.hero_asset;
    brief.visual_direction.supporting_assets = brief.visual_direction.supporting_assets.map((asset) => assetMap.get(asset) || asset);
  }

  if (state.uploadedAssets.length) {
    const uploads = state.uploadedAssets.filter((asset) => asset.kind !== "video").map((asset) => ({
      path: asset.dataUrl,
      type: "image",
      subject: asset.subject,
      orientation: "unknown",
      crop_notes: "User-uploaded authorized product image"
    }));
    brief.product.assets.push(...uploads);
    brief.visual_direction.supporting_assets.push(...uploads.map((asset) => asset.path));
  }
  return brief;
}

function renderPreview() {
  syncBriefFromBuilder();
  renderPublishChecks();
  elements.pagePreview.srcdoc = buildLandingPage(getRenderableBrief(false));
}

function buildLandingPage(brief) {
  if (state.pageTemplate === "template2") return buildWorkwearLandingPage(brief);
  if (state.pageTemplate === "template3") return buildGardenLandingPage(brief);
  if (state.pageTemplate === "template4") return buildMotionLandingPage(brief);
  if (state.pageTemplate === "template5") return buildProofLandingPage(brief);
  return buildEditorialLandingPage(brief);
}

function buildEditorialLandingPage(brief) {
  const product = brief.product;
  const hero = brief.copy.hero;
  const strategy = brief.strategy;
  const points = brief.selling_points || [];
  const benefits = brief.copy.benefit_sections || [];
  const heroAsset = brief.visual_direction.hero_asset || product.assets[0]?.path || "";
  const supportingAssets = brief.visual_direction.supporting_assets.length
    ? brief.visual_direction.supporting_assets
    : product.assets.slice(1).map((asset) => asset.path);
  const secondaryAsset = supportingAssets[0] || heroAsset;
  const tertiaryAsset = supportingAssets[1] || secondaryAsset;
  const purchaseUrl = safeUrl(product.purchase_url);
  const hasPurchaseUrl = purchaseUrl !== "#details";
  const cta = hero.primary_cta || brief.campaign.primary_action || "Explore the details";
  const finalCta = hasPurchaseUrl ? (brief.copy.offer.cta || cta) : "Explore the details";
  const title = brief.copy.seo.title || `${product.name} | OGL`;
  const description = brief.copy.seo.description || strategy.one_sentence_positioning || "";
  const scenarioItems = brief.copy.versatility.scenarios || [];
  const proofPoints = brief.copy.sensory_proof.proof_points || [];

  const valuePoints = points.slice(0, 3).map((point) => `
    <article class="value-point">
      <p>0${escapeHtml(point.rank)}</p>
      <h2>${escapeHtml(point.headline)}</h2>
      <span>${escapeHtml(point.body)}</span>
    </article>
  `).join("");

  const scenarioMarkup = scenarioItems.map((scenario, index) => `
    <li><span>0${index + 1}</span>${escapeHtml(scenario)}</li>
  `).join("");

  const proofMarkup = proofPoints.map((proof) => `<li>${escapeHtml(proof)}</li>`).join("");
  const offerText = product.offer
    ? `<p class="verified-offer">${escapeHtml(product.offer)}</p>`
    : "";
  const factsText = product.facts.join(" ").toLowerCase();
  const hasTwoVerifiedFits = factsText.includes("relaxed-fit") && factsText.includes("slim-fit");
  const firstView = hasTwoVerifiedFits
    ? { title: "Relaxed fit", body: "Soft and forgiving, with room to move." }
    : { title: benefits[0]?.headline || points[0]?.headline || product.category, body: benefits[0]?.body || points[0]?.proof_line || "" };
  const secondView = hasTwoVerifiedFits
    ? { title: "Slim fit", body: "Clean, close, and streamlined." }
    : { title: benefits[1]?.headline || points[1]?.headline || "Product detail", body: benefits[1]?.body || points[1]?.proof_line || "" };
  const heroMediaMarkup = heroAsset
    ? `<img class="hero-media" src="${escapeHtml(heroAsset)}" alt="${escapeHtml(product.name || product.category || "OGL product")}">`
    : `<div class="asset-placeholder hero-media" role="img" aria-label="Product photography required"><span>Product photography required</span></div>`;
  const proofMediaMarkup = secondaryAsset
    ? `<img class="proof-photo" src="${escapeHtml(secondaryAsset)}" alt="${escapeHtml(product.name || "OGL product")} construction and silhouette" loading="lazy">`
    : `<div class="asset-placeholder proof-photo" role="img" aria-label="Construction detail photography required"><span>Construction detail photography required</span></div>`;
  const fitsMarkup = heroAsset ? `
    <section class="fits" id="fits">
      <div class="section-heading">
        <h2>${escapeHtml(benefits[1]?.headline || "Your kind of polished")}</h2>
        <p>${escapeHtml(benefits[1]?.body || strategy.one_sentence_positioning || "")}</p>
      </div>
      <div class="fit-grid">
        <figure class="fit-item">
          <img src="${escapeHtml(heroAsset)}" alt="${escapeHtml(firstView.title)} · ${escapeHtml(product.name || "OGL product")}" loading="lazy">
          <figcaption><h3>${escapeHtml(firstView.title)}</h3><p>${escapeHtml(firstView.body)}</p></figcaption>
        </figure>
        <figure class="fit-item">
          <img src="${escapeHtml(tertiaryAsset || secondaryAsset)}" alt="${escapeHtml(secondView.title)} · ${escapeHtml(product.name || "OGL product")}" loading="lazy">
          <figcaption><h3>${escapeHtml(secondView.title)}</h3><p>${escapeHtml(secondView.body)}</p></figcaption>
        </figure>
      </div>
    </section>` : "";
  const fitsLink = heroAsset ? `<a href="#fits">Fits</a>` : "";

  return `<!doctype html>
<html lang="en-US">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description)}">
  <title>${escapeHtml(title)}</title>
  <style>
    :root{--ink:#111;--cocoa:#764b38;--olive:#9aa45f;--ivory:#f7f3eb;--white:#fff;--stone:#d9d3ca;--muted:#69635d;--max:1440px;--r:4px}
    *{box-sizing:border-box}html{scroll-behavior:smooth;color:var(--ink);background:var(--white);font-family:"Helvetica Neue",Arial,sans-serif}body{margin:0;overflow-x:hidden}a{color:inherit}button,a{letter-spacing:0}img{display:block;max-width:100%}
    .site-header{position:relative;z-index:5;display:flex;width:100%;height:68px;align-items:center;justify-content:space-between;padding:0 48px;border-bottom:1px solid rgba(17,17,17,.18);background:var(--white)}
    .logo{font-family:Georgia,"Times New Roman",serif;font-size:29px;text-decoration:none}.header-links{display:flex;gap:28px;align-items:center}.header-links a{font-size:11px;text-decoration:none}.header-cta,.primary-cta{display:inline-flex;min-height:48px;align-items:center;justify-content:center;padding:0 24px;color:var(--white);border:0;border-radius:var(--r);background:var(--cocoa);font-size:12px;font-weight:600;text-decoration:none}.header-cta{min-height:42px;padding:0 18px}
    .hero{position:relative;display:grid;min-height:720px;grid-template-columns:44% 56%;overflow:hidden;background:var(--ivory)}.hero-media{width:100%;height:100%;min-height:720px;grid-column:2;grid-row:1;object-fit:cover;object-position:center 38%}.asset-placeholder{display:grid;place-items:center;color:#746e68;border:1px dashed #a9a29a;background:#e6e3de;font-size:11px;text-transform:uppercase}.asset-placeholder span{padding:16px}.hero-copy{position:relative;z-index:2;display:grid;max-width:none;align-content:center;grid-column:1;grid-row:1;padding:9vw 7vw;color:var(--ink)}
    .eyebrow,.section-label{margin:0 0 13px;font-size:10px;font-weight:700;letter-spacing:0;text-transform:uppercase}.eyebrow{color:var(--cocoa)}h1{max-width:650px;margin:0;font-family:Georgia,"Times New Roman",serif;font-size:70px;font-weight:400;line-height:.98;letter-spacing:0}.hero-sub{max-width:540px;margin:22px 0 27px;font-size:19px;line-height:1.5}.hero-copy .primary-cta{justify-self:start}
    .value-band{display:grid;max-width:var(--max);min-height:220px;margin:0 auto;grid-template-columns:repeat(3,1fr);border-bottom:1px solid var(--stone)}.value-point{padding:42px 42px 36px;border-right:1px solid var(--stone)}.value-point:last-child{border-right:0}.value-point p{margin:0 0 24px;color:var(--cocoa);font-family:Georgia,"Times New Roman",serif;font-size:14px}.value-point h2{margin:0 0 13px;font-family:Georgia,"Times New Roman",serif;font-size:28px;font-weight:400}.value-point span{display:block;max-width:340px;color:var(--muted);font-size:13px;line-height:1.65}
    .intro{display:grid;min-height:410px;place-items:center;padding:72px 24px;text-align:center;background:var(--white)}.intro-inner{max-width:840px}.intro h2{margin:0 0 22px;font-family:Georgia,"Times New Roman",serif;font-size:51px;font-weight:400;line-height:1.08}.intro p{max-width:630px;margin:0 auto;color:var(--muted);font-size:16px;line-height:1.75}
    .proof-split{display:grid;min-height:690px;grid-template-columns:55% 45%;background:var(--cocoa)}.proof-photo{width:100%;height:100%;min-height:690px;object-fit:cover;object-position:center}.proof-copy{display:grid;align-content:center;padding:70px 11%;color:var(--white)}.proof-copy .section-label{color:#d5cfb4}.proof-copy h2{max-width:480px;margin:0 0 24px;font-family:Georgia,"Times New Roman",serif;font-size:50px;font-weight:400;line-height:1.08}.proof-copy>p{max-width:500px;margin:0 0 32px;color:#efe9e2;font-size:15px;line-height:1.75}.proof-list{display:grid;gap:0;margin:0;padding:0;list-style:none;border-top:1px solid rgba(255,255,255,.32)}.proof-list li{padding:15px 0;border-bottom:1px solid rgba(255,255,255,.32);font-size:12px}
    .fits{padding:104px 48px 112px;background:var(--ivory)}.section-heading{display:flex;max-width:var(--max);align-items:end;justify-content:space-between;gap:30px;margin:0 auto 45px}.section-heading h2{max-width:660px;margin:0;font-family:Georgia,"Times New Roman",serif;font-size:50px;font-weight:400;line-height:1.08}.section-heading p{max-width:450px;margin:0;color:var(--muted);font-size:14px;line-height:1.7}.fit-grid{display:grid;max-width:var(--max);margin:0 auto;grid-template-columns:1fr 1fr;gap:18px}.fit-item{margin:0}.fit-item img{width:100%;aspect-ratio:4/5;object-fit:cover;background:#dedbd5}.fit-item figcaption{display:flex;align-items:start;justify-content:space-between;gap:20px;padding:18px 0;border-bottom:1px solid var(--stone)}.fit-item h3{margin:0;font-family:Georgia,"Times New Roman",serif;font-size:25px;font-weight:400}.fit-item p{max-width:270px;margin:2px 0 0;color:var(--muted);font-size:11px;line-height:1.55;text-align:right}
    .life{display:grid;min-height:600px;grid-template-columns:1fr 1fr;color:var(--white);background:var(--ink)}.life-copy{display:grid;align-content:center;padding:80px 10%}.life-copy .section-label{color:var(--olive)}.life-copy h2{max-width:560px;margin:0 0 25px;font-family:Georgia,"Times New Roman",serif;font-size:49px;font-weight:400;line-height:1.08}.life-copy>p{max-width:510px;margin:0;color:#bbb6b0;font-size:15px;line-height:1.75}.scenario-list{display:grid;align-content:center;margin:0;padding:75px 10%;list-style:none;border-left:1px solid #353535}.scenario-list li{display:grid;grid-template-columns:50px 1fr;gap:10px;padding:24px 0;border-bottom:1px solid #353535;font-family:Georgia,"Times New Roman",serif;font-size:24px}.scenario-list span{color:var(--olive);font-family:"Helvetica Neue",Arial,sans-serif;font-size:10px}
    .final{display:grid;min-height:470px;place-items:center;padding:80px 24px;text-align:center;background:var(--white)}.final-inner{max-width:720px}.final h2{margin:0 0 18px;font-family:Georgia,"Times New Roman",serif;font-size:55px;font-weight:400;line-height:1.08}.final p{margin:0 auto 28px;color:var(--muted);font-size:16px;line-height:1.65}.final .verified-offer{color:var(--cocoa);font-size:13px;font-weight:700}.footer{display:flex;min-height:116px;align-items:center;justify-content:space-between;padding:30px 48px;color:#aaa;background:var(--ink);font-size:10px}.footer .logo{color:var(--white)}.sticky-cta{display:none}
    @media(max-width:760px){body{padding-bottom:68px}.site-header{height:58px;padding:0 18px}.logo{font-size:24px}.header-links>a:not(.header-cta){display:none}.header-cta{display:none}.hero{min-height:0;grid-template-columns:1fr}.hero-media{min-height:440px;grid-column:1;grid-row:1;object-position:center 26%}.hero-copy{grid-column:1;grid-row:2;padding:52px 22px 58px}.eyebrow{margin-bottom:9px}h1{font-size:46px;line-height:1}.hero-sub{max-width:340px;margin:14px 0 20px;font-size:15px;line-height:1.45}.primary-cta{min-height:46px;padding:0 19px}.value-band{grid-template-columns:1fr;min-height:0}.value-point{padding:28px 22px;border-right:0;border-bottom:1px solid var(--stone)}.value-point p{margin-bottom:12px}.value-point h2{font-size:25px}.intro{min-height:360px;padding:65px 22px}.intro h2{font-size:38px}.intro p{font-size:14px}.proof-split{grid-template-columns:1fr;min-height:0}.proof-photo{min-height:420px;max-height:520px}.proof-copy{padding:58px 23px}.proof-copy h2{font-size:39px}.fits{padding:72px 20px 78px}.section-heading{align-items:start;flex-direction:column;margin-bottom:30px}.section-heading h2{font-size:39px}.fit-grid{grid-template-columns:1fr;gap:38px}.fit-item figcaption{align-items:start;flex-direction:column;gap:7px}.fit-item p{text-align:left}.life{grid-template-columns:1fr;min-height:0}.life-copy{padding:68px 23px}.life-copy h2{font-size:39px}.scenario-list{padding:0 23px 62px;border-left:0}.scenario-list li{font-size:21px}.final{min-height:390px;padding:70px 23px}.final h2{font-size:41px}.footer{min-height:100px;padding:25px 22px}.sticky-cta{position:fixed;z-index:8;right:0;bottom:0;left:0;display:flex;min-height:68px;align-items:center;justify-content:center;padding:9px 12px calc(9px + env(safe-area-inset-bottom));background:var(--white);box-shadow:0 -2px 12px rgba(17,17,17,.12)}.sticky-cta .primary-cta{width:100%}}
    @media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
  </style>
</head>
<body class="template-editorial">
  <header class="site-header">
    <a class="logo" href="#top" aria-label="OGL home">OGL</a>
    <nav class="header-links" aria-label="Campaign navigation">
      <a href="#details">Details</a>
      ${fitsLink}
      <a class="header-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(cta)}</a>
    </nav>
  </header>

  <main id="top">
    <section class="hero" aria-labelledby="hero-title">
      ${heroMediaMarkup}
      <div class="hero-copy">
        <p class="eyebrow">${escapeHtml(hero.eyebrow || "OGL")}</p>
        <h1 id="hero-title">${escapeHtml(hero.headline || product.name || product.category)}</h1>
        <p class="hero-sub">${escapeHtml(hero.subhead || strategy.central_promise || "")}</p>
        <a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(cta)}</a>
      </div>
    </section>

    <section class="value-band" id="details" aria-label="Product benefits">${valuePoints}</section>

    <section class="intro">
      <div class="intro-inner">
        <p class="section-label">Designed from the inside out</p>
        <h2>${escapeHtml(brief.copy.section_intro.headline || strategy.central_promise)}</h2>
        <p>${escapeHtml(brief.copy.section_intro.body || strategy.reason_to_believe || "")}</p>
      </div>
    </section>

    <section class="proof-split">
      ${proofMediaMarkup}
      <div class="proof-copy">
        <p class="section-label">Sensory comfort</p>
        <h2>${escapeHtml(brief.copy.sensory_proof.headline || points[0]?.headline || "")}</h2>
        <p>${escapeHtml(brief.copy.sensory_proof.body || points[0]?.body || "")}</p>
        ${proofMarkup ? `<ul class="proof-list">${proofMarkup}</ul>` : ""}
      </div>
    </section>

    ${fitsMarkup}

    <section class="life">
      <div class="life-copy">
        <p class="section-label">Real-life versatility</p>
        <h2>${escapeHtml(brief.copy.versatility.headline || "Made for the day between plans")}</h2>
        <p>${escapeHtml(brief.copy.versatility.body || "")}</p>
      </div>
      ${scenarioMarkup ? `<ul class="scenario-list">${scenarioMarkup}</ul>` : ""}
    </section>

    <section class="final">
      <div class="final-inner">
        <p class="section-label">OGL</p>
        <h2>${escapeHtml(brief.copy.offer.headline || strategy.central_promise)}</h2>
        <p>${escapeHtml(brief.copy.offer.body || strategy.one_sentence_positioning || "")}</p>
        ${offerText}
        <a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(finalCta)}</a>
      </div>
    </section>
  </main>

  <footer class="footer"><a class="logo" href="#top">OGL</a><span>Campaign preview · Product claims require final brand approval.</span></footer>
  <div class="sticky-cta"><a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(finalCta)}</a></div>
</body>
</html>`;
}

function buildWorkwearLandingPage(brief) {
  const product = brief.product;
  const copy = brief.copy;
  const hero = copy.hero;
  const strategy = brief.strategy;
  const points = brief.selling_points || [];
  const benefits = copy.benefit_sections || [];
  const purchaseUrl = safeUrl(product.purchase_url);
  const cta = hero.primary_cta || brief.campaign.primary_action || "Explore the details";
  const finalCta = purchaseUrl === "#details" ? "Explore the details" : (copy.offer.cta || cta);
  const title = copy.seo.title || `${product.name} | OGL`;
  const description = copy.seo.description || strategy.one_sentence_positioning || "";
  const assetPaths = [...new Set([
    brief.visual_direction.hero_asset,
    ...brief.visual_direction.supporting_assets,
    ...product.assets.map((asset) => asset.path)
  ].filter(Boolean))];
  const heroAsset = assetPaths[0] || "";
  const detailItems = [
    ...points.map((point) => ({ headline: point.headline, body: point.proof_line || point.body })),
    ...benefits.map((benefit) => ({ headline: benefit.headline, body: benefit.body }))
  ].filter((item) => item.headline).slice(0, 4);
  while (detailItems.length < 4) {
    detailItems.push({
      headline: product.category || "Considered comfort",
      body: strategy.reason_to_believe || strategy.one_sentence_positioning || ""
    });
  }
  const scenarios = (copy.versatility.scenarios || []).slice(0, 3);
  while (scenarios.length < 3) scenarios.push(points[scenarios.length]?.pillar || "Everyday ease");

  const imageMarkup = (asset, className, alt, eager = false) => asset
    ? `<img class="${className}" src="${escapeHtml(asset)}" alt="${escapeHtml(alt)}"${eager ? "" : ' loading="lazy"'}>`
    : `<div class="${className} asset-placeholder" role="img" aria-label="Product photography required"><span>Product photography required</span></div>`;
  const detailMarkup = detailItems.map((item, index) => `
    <article class="detail-item">
      ${imageMarkup(assetPaths[index % Math.max(assetPaths.length, 1)], "detail-image", `${product.name || "OGL product"} · ${item.headline}`)}
      <div class="detail-copy">
        <span>0${index + 1}</span>
        <h3>${escapeHtml(item.headline)}</h3>
        <p>${escapeHtml(item.body)}</p>
        <div class="swatches" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
      </div>
    </article>
  `).join("");
  const lifestyleMarkup = scenarios.map((scenario, index) => `
    <figure class="life-item">
      ${imageMarkup(assetPaths[(index + 1) % Math.max(assetPaths.length, 1)], "life-image", `${product.name || "OGL product"} styled for ${scenario}`)}
      <figcaption><span>0${index + 1}</span><h3>${escapeHtml(scenario)}</h3></figcaption>
    </figure>
  `).join("");
  const announcement = copy.announcement_bar
    ? `<div class="announcement">${escapeHtml(copy.announcement_bar)}</div>`
    : "";
  const offerText = product.offer ? `<p class="verified-offer">${escapeHtml(product.offer)}</p>` : "";

  return `<!doctype html>
<html lang="en-US">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description)}">
  <title>${escapeHtml(title)}</title>
  <style>
    :root{--ink:#101010;--warm:#f3f0ea;--white:#fff;--line:#d8d4ce;--muted:#66625d;--max:1440px;--r:4px}
    *{box-sizing:border-box}html{scroll-behavior:smooth;color:var(--ink);background:var(--white);font-family:"Helvetica Neue",Arial,sans-serif}body{margin:0;overflow-x:hidden}a{color:inherit;letter-spacing:0}img{display:block;max-width:100%}.asset-placeholder{display:grid;place-items:center;color:#6c6863;border:1px dashed #aaa49c;background:#dedbd5;font-size:10px;text-transform:uppercase}.asset-placeholder span{padding:16px;text-align:center}
    .announcement{display:grid;min-height:28px;place-items:center;padding:6px 18px;color:var(--white);background:var(--ink);font-size:10px}.site-header{position:relative;z-index:5;display:flex;min-height:66px;align-items:center;justify-content:space-between;padding:0 42px;border-bottom:1px solid var(--line);background:var(--white)}.logo{font-family:Georgia,"Times New Roman",serif;font-size:31px;text-decoration:none}.site-nav{display:flex;align-items:center;gap:28px}.site-nav a{font-size:11px;text-decoration:none}.nav-cta{display:inline-flex;min-height:40px;align-items:center;padding:0 18px;color:var(--white);border-radius:var(--r);background:var(--ink);font-weight:700}
    .hero{position:relative;display:grid;min-height:calc(100svh - 66px);align-items:end;overflow:hidden;background:#c8c2ba}.hero-media{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 34%}.hero-copy{position:relative;z-index:2;max-width:650px;margin:0 0 8svh 6vw;color:var(--white);text-shadow:0 1px 14px rgba(0,0,0,.42)}.eyebrow,.section-label{margin:0 0 13px;font-size:10px;font-weight:700;letter-spacing:0;text-transform:uppercase}.hero h1{max-width:620px;margin:0;font-family:Georgia,"Times New Roman",serif;font-size:72px;font-weight:400;line-height:1}.hero-sub{max-width:540px;margin:20px 0 26px;font-size:18px;line-height:1.55}.primary-cta{display:inline-flex;min-height:50px;align-items:center;justify-content:center;padding:0 25px;color:var(--white);border-radius:var(--r);background:var(--ink);font-size:12px;font-weight:700;text-decoration:none;text-shadow:none}
    .collection{padding:96px 38px 112px;background:var(--white)}.collection-heading{display:grid;max-width:860px;place-items:center;margin:0 auto 48px;text-align:center}.collection-heading h2{margin:0 0 17px;font-family:Georgia,"Times New Roman",serif;font-size:49px;font-weight:400;line-height:1.1}.collection-heading p{max-width:660px;margin:0;color:var(--muted);font-size:14px;line-height:1.7}.detail-grid{display:grid;max-width:var(--max);margin:0 auto;grid-template-columns:repeat(4,1fr);gap:14px}.detail-item{min-width:0}.detail-image{width:100%;aspect-ratio:3/4;object-fit:cover;background:#e1ded8}.detail-copy{padding:16px 2px 10px}.detail-copy>span{color:#837d75;font-size:9px}.detail-copy h3{min-height:52px;margin:9px 0 7px;font-family:Georgia,"Times New Roman",serif;font-size:22px;font-weight:400;line-height:1.18}.detail-copy p{min-height:60px;margin:0;color:var(--muted);font-size:11px;line-height:1.55}.swatches{display:flex;gap:7px;margin-top:15px}.swatches i{display:block;width:13px;height:13px;border:1px solid #aaa;border-radius:50%;background:#191919}.swatches i:nth-child(2){background:#765343}.swatches i:nth-child(3){background:#a1a77a}.swatches i:nth-child(4){background:#ece6da}.swatches i:nth-child(5){background:#aaa39a}.collection-action{display:flex;justify-content:center;margin-top:48px}
    .story{padding:108px 38px 118px;background:var(--warm)}.story-heading{max-width:800px;margin:0 auto 50px;text-align:center}.story-heading h2{margin:0 0 18px;font-family:Georgia,"Times New Roman",serif;font-size:55px;font-weight:400;line-height:1.08}.story-heading p{max-width:650px;margin:0 auto;color:var(--muted);font-size:15px;line-height:1.7}.life-grid{display:grid;max-width:var(--max);margin:0 auto;grid-template-columns:repeat(3,1fr);gap:14px}.life-item{margin:0}.life-image{width:100%;aspect-ratio:4/5;object-fit:cover;background:#d7d3cd}.life-item figcaption{display:grid;grid-template-columns:30px 1fr;gap:10px;padding:17px 3px 0}.life-item figcaption span{color:#837d75;font-size:9px}.life-item h3{margin:0;font-family:Georgia,"Times New Roman",serif;font-size:24px;font-weight:400}
    .proof{display:grid;min-height:550px;grid-template-columns:42% 58%;background:var(--ink);color:var(--white)}.proof-copy{display:grid;align-content:center;padding:74px 12%}.proof-copy h2{margin:0 0 22px;font-family:Georgia,"Times New Roman",serif;font-size:48px;font-weight:400;line-height:1.08}.proof-copy p{margin:0;color:#c4c0bb;font-size:14px;line-height:1.75}.proof-list{display:grid;align-content:center;margin:0;padding:70px 10%;list-style:none;border-left:1px solid #363636}.proof-list li{display:grid;grid-template-columns:40px 1fr;gap:15px;padding:22px 0;border-bottom:1px solid #363636;font-family:Georgia,"Times New Roman",serif;font-size:23px}.proof-list span{color:#aaa47e;font-family:"Helvetica Neue",Arial,sans-serif;font-size:9px}
    .final{display:grid;min-height:450px;place-items:center;padding:80px 22px;text-align:center}.final-inner{max-width:700px}.final h2{margin:0 0 18px;font-family:Georgia,"Times New Roman",serif;font-size:52px;font-weight:400;line-height:1.1}.final p{margin:0 auto 27px;color:var(--muted);font-size:15px;line-height:1.7}.verified-offer{color:#765343!important;font-size:12px!important;font-weight:700}.footer{display:flex;min-height:110px;align-items:center;justify-content:space-between;padding:30px 42px;color:#a8a8a8;background:var(--ink);font-size:10px}.footer .logo{color:var(--white)}.sticky-cta{display:none}
    @media(max-width:760px){body{padding-bottom:68px}.site-header{min-height:58px;padding:0 18px}.logo{font-size:25px}.site-nav>a:not(.nav-cta){display:none}.nav-cta{display:none}.hero{min-height:72svh}.hero-media{object-position:center 27%}.hero-copy{max-width:calc(100% - 40px);margin:0 20px 38px}.hero h1{font-size:46px}.hero-sub{margin:14px 0 20px;font-size:15px}.collection{padding:66px 16px 75px}.collection-heading{margin-bottom:30px}.collection-heading h2{font-size:38px}.detail-grid{grid-template-columns:1fr 1fr;gap:28px 9px}.detail-copy h3{min-height:44px;font-size:19px}.detail-copy p{min-height:86px}.story{padding:72px 16px 76px}.story-heading h2{font-size:40px}.life-grid{grid-template-columns:1fr;gap:42px}.proof{grid-template-columns:1fr}.proof-copy{padding:65px 22px}.proof-copy h2{font-size:39px}.proof-list{padding:0 22px 60px;border-left:0}.proof-list li{font-size:20px}.final{min-height:390px;padding:70px 22px}.final h2{font-size:41px}.footer{min-height:96px;padding:24px 20px}.sticky-cta{position:fixed;z-index:8;right:0;bottom:0;left:0;display:flex;min-height:68px;align-items:center;padding:9px 12px calc(9px + env(safe-area-inset-bottom));background:var(--white);box-shadow:0 -2px 12px rgba(17,17,17,.12)}.sticky-cta .primary-cta{width:100%}}
    @media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
  </style>
</head>
<body class="template-workwear">
  ${announcement}
  <header class="site-header">
    <a class="logo" href="#top" aria-label="OGL home">OGL</a>
    <nav class="site-nav" aria-label="Campaign navigation">
      <a href="#details">The details</a>
      <a href="#story">Ways to wear</a>
      <a class="nav-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(cta)}</a>
    </nav>
  </header>
  <main id="top">
    <section class="hero" aria-labelledby="hero-title">
      ${imageMarkup(heroAsset, "hero-media", product.name || product.category || "OGL product", true)}
      <div class="hero-copy">
        <p class="eyebrow">${escapeHtml(hero.eyebrow || "OGL Workwear")}</p>
        <h1 id="hero-title">${escapeHtml(hero.headline || product.name || product.category)}</h1>
        <p class="hero-sub">${escapeHtml(hero.subhead || strategy.central_promise || "")}</p>
        <a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(cta)}</a>
      </div>
    </section>
    <section class="collection" id="details">
      <div class="collection-heading">
        <p class="section-label">The workwear edit</p>
        <h2>${escapeHtml(copy.section_intro.headline || strategy.central_promise)}</h2>
        <p>${escapeHtml(copy.section_intro.body || strategy.reason_to_believe || "")}</p>
      </div>
      <div class="detail-grid">${detailMarkup}</div>
      <div class="collection-action"><a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(cta)}</a></div>
    </section>
    <section class="story" id="story">
      <div class="story-heading">
        <p class="section-label">Made for real days</p>
        <h2>${escapeHtml(copy.versatility.headline || "From desk to dinner")}</h2>
        <p>${escapeHtml(copy.versatility.body || strategy.one_sentence_positioning || "")}</p>
      </div>
      <div class="life-grid">${lifestyleMarkup}</div>
    </section>
    <section class="proof">
      <div class="proof-copy">
        <p class="section-label">Considered comfort</p>
        <h2>${escapeHtml(copy.sensory_proof.headline || points[0]?.headline || "")}</h2>
        <p>${escapeHtml(copy.sensory_proof.body || points[0]?.body || "")}</p>
      </div>
      <ol class="proof-list">${points.slice(0, 3).map((point, index) => `<li><span>0${index + 1}</span>${escapeHtml(point.headline)}</li>`).join("")}</ol>
    </section>
    <section class="final">
      <div class="final-inner">
        <p class="section-label">OGL</p>
        <h2>${escapeHtml(copy.offer.headline || strategy.central_promise)}</h2>
        <p>${escapeHtml(copy.offer.body || strategy.one_sentence_positioning || "")}</p>
        ${offerText}
        <a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(finalCta)}</a>
      </div>
    </section>
  </main>
  <footer class="footer"><a class="logo" href="#top">OGL</a><span>Campaign preview · Product claims require final brand approval.</span></footer>
  <div class="sticky-cta"><a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(finalCta)}</a></div>
</body>
</html>`;
}

function buildGardenLandingPage(brief) {
  const product = brief.product;
  const copy = brief.copy;
  const hero = copy.hero;
  const strategy = brief.strategy;
  const points = brief.selling_points || [];
  const benefits = copy.benefit_sections || [];
  const purchaseUrl = safeUrl(product.purchase_url);
  const cta = hero.primary_cta || brief.campaign.primary_action || "Explore the details";
  const finalCta = purchaseUrl === "#details" ? "Explore the details" : (copy.offer.cta || cta);
  const title = copy.seo.title || `${product.name} | OGL`;
  const description = copy.seo.description || strategy.one_sentence_positioning || "";
  const assets = [...new Set([
    brief.visual_direction.hero_asset,
    ...brief.visual_direction.supporting_assets,
    ...product.assets.map((asset) => asset.path)
  ].filter(Boolean))];
  const heroAsset = assets[0] || "";
  const sceneAsset = assets[1] || heroAsset;
  const collectionItems = [
    ...points.map((point) => ({ headline: point.headline, body: point.proof_line || point.body })),
    ...benefits.map((benefit) => ({ headline: benefit.headline, body: benefit.body }))
  ].filter((item) => item.headline).slice(0, 4);
  while (collectionItems.length < 4) {
    collectionItems.push({
      headline: product.category || "Considered comfort",
      body: strategy.reason_to_believe || strategy.one_sentence_positioning || ""
    });
  }
  const featureItems = points.slice(0, 3).map((point) => ({
    eyebrow: point.pillar,
    headline: point.headline,
    body: point.body,
    proof: point.proof_line
  }));
  for (const benefit of benefits) {
    if (featureItems.length >= 3) break;
    featureItems.push({
      eyebrow: "Product detail",
      headline: benefit.headline,
      body: benefit.body,
      proof: benefit.proof_points?.join(" · ") || ""
    });
  }
  while (featureItems.length < 3) {
    featureItems.push({
      eyebrow: "OGL design",
      headline: product.category || "Made with intention",
      body: strategy.one_sentence_positioning || "",
      proof: strategy.reason_to_believe || ""
    });
  }

  const imageMarkup = (asset, className, alt, eager = false) => asset
    ? `<img class="${className}" src="${escapeHtml(asset)}" alt="${escapeHtml(alt)}"${eager ? "" : ' loading="lazy"'}>`
    : `<div class="${className} asset-placeholder" role="img" aria-label="Product photography required"><span>Product photography required</span></div>`;
  const collectionMarkup = collectionItems.map((item, index) => `
    <article class="garden-product">
      ${imageMarkup(assets[index % Math.max(assets.length, 1)], "garden-product-image", `${product.name || "OGL product"} · ${item.headline}`)}
      <div class="garden-product-copy">
        <span>0${index + 1}</span>
        <h3>${escapeHtml(item.headline)}</h3>
        <p>${escapeHtml(item.body)}</p>
      </div>
    </article>
  `).join("");
  const featureMarkup = featureItems.map((item, index) => `
    <article class="garden-feature">
      ${imageMarkup(assets[(index + 1) % Math.max(assets.length, 1)], "garden-feature-image", `${product.name || "OGL product"} · ${item.headline}`)}
      <div class="garden-feature-copy">
        <span class="feature-number">0${index + 1}</span>
        <p class="section-label">${escapeHtml(item.eyebrow || "Product detail")}</p>
        <h2>${escapeHtml(item.headline)}</h2>
        <p class="feature-body">${escapeHtml(item.body)}</p>
        ${item.proof ? `<p class="feature-proof">${escapeHtml(item.proof)}</p>` : ""}
      </div>
    </article>
  `).join("");
  const offerText = product.offer ? `<p class="verified-offer">${escapeHtml(product.offer)}</p>` : "";

  return `<!doctype html>
<html lang="en-US">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description)}">
  <title>${escapeHtml(title)}</title>
  <style>
    :root{--ink:#111511;--forest:#263b34;--moss:#8d9068;--ivory:#f4f1e9;--white:#fff;--line:#d8d4cc;--muted:#696962;--max:1440px;--r:4px}
    *{box-sizing:border-box}html{scroll-behavior:smooth;color:var(--ink);background:var(--white);font-family:"Helvetica Neue",Arial,sans-serif}body{margin:0;overflow-x:hidden}a{color:inherit;letter-spacing:0}img{display:block;max-width:100%}.asset-placeholder{display:grid;place-items:center;color:#716f68;border:1px dashed #a7a39a;background:#ddd9d1;font-size:10px;text-transform:uppercase}.asset-placeholder span{padding:16px;text-align:center}
    .site-header{position:relative;z-index:5;display:flex;min-height:66px;align-items:center;justify-content:space-between;padding:0 42px;border-bottom:1px solid var(--line);background:var(--white)}.logo{font-family:Georgia,"Times New Roman",serif;font-size:31px;text-decoration:none}.site-nav{display:flex;align-items:center;gap:28px}.site-nav a{font-size:11px;text-decoration:none}.nav-cta,.primary-cta{display:inline-flex;min-height:44px;align-items:center;justify-content:center;padding:0 20px;color:var(--white);border-radius:var(--r);background:var(--ink);font-size:11px;font-weight:700;text-decoration:none}.nav-cta{min-height:38px}
    .garden-hero{position:relative;display:grid;min-height:calc(100svh - 66px);align-items:center;overflow:hidden;background:var(--forest)}.garden-hero::after{position:absolute;inset:0;background:rgba(18,36,30,.36);content:""}.garden-hero-media{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center}.garden-hero-copy{position:relative;z-index:2;max-width:650px;margin-left:6vw;color:var(--white)}.eyebrow,.section-label{margin:0 0 14px;font-size:10px;font-weight:700;letter-spacing:0;text-transform:uppercase}.garden-hero h1{max-width:620px;margin:0;font-family:Georgia,"Times New Roman",serif;font-size:76px;font-weight:400;line-height:1}.garden-hero-sub{max-width:540px;margin:22px 0 28px;font-size:18px;line-height:1.6}.garden-hero .primary-cta{color:var(--ink);background:var(--white)}
    .garden-scene{position:relative;display:grid;min-height:620px;align-items:start;overflow:hidden;background:#809083}.garden-scene::after{position:absolute;inset:0;background:rgba(18,32,27,.2);content:""}.garden-scene-image{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.garden-scene-copy{position:relative;z-index:2;max-width:580px;margin:70px 0 0 6vw;color:var(--white)}.garden-scene h2{margin:0 0 16px;font-family:Georgia,"Times New Roman",serif;font-size:51px;font-weight:400;line-height:1.08}.garden-scene p{max-width:500px;margin:0;font-size:15px;line-height:1.7}
    .garden-collection{padding:92px 30px 108px;background:var(--ivory)}.garden-heading{display:flex;max-width:var(--max);align-items:end;justify-content:space-between;gap:40px;margin:0 auto 48px}.garden-heading h2{max-width:760px;margin:0;font-family:Georgia,"Times New Roman",serif;font-size:49px;font-weight:400;line-height:1.08}.garden-heading p{max-width:430px;margin:0;color:var(--muted);font-size:13px;line-height:1.7}.garden-product-grid{display:grid;max-width:var(--max);margin:0 auto;grid-template-columns:repeat(4,1fr);gap:18px}.garden-product{min-width:0}.garden-product-image{width:100%;aspect-ratio:4/3;object-fit:cover;background:#ddd9d1}.garden-product-copy{display:grid;min-height:172px;align-content:start;padding:17px 0;border-bottom:1px solid #aaa59c}.garden-product-copy>span{color:var(--moss);font-size:9px}.garden-product h3{margin:10px 0 8px;font-family:Georgia,"Times New Roman",serif;font-size:22px;font-weight:400;line-height:1.18}.garden-product p{margin:0;color:var(--muted);font-size:11px;line-height:1.55}.garden-action{display:flex;justify-content:center;margin-top:45px}.garden-action .primary-cta{background:var(--forest)}
    .garden-features{background:var(--white)}.garden-feature{display:grid;min-height:600px;grid-template-columns:1fr 1fr}.garden-feature-image{width:100%;height:100%;min-height:600px;object-fit:cover;background:#dedbd5}.garden-feature-copy{display:grid;align-content:center;padding:78px 10%;background:var(--white)}.garden-feature:nth-child(even) .garden-feature-image{order:2}.garden-feature:nth-child(even) .garden-feature-copy{order:1;background:#f0f1ed}.feature-number{display:grid;width:38px;height:38px;place-items:center;margin-bottom:34px;border:1px solid var(--forest);border-radius:50%;color:var(--forest);font-size:10px}.garden-feature h2{max-width:510px;margin:0 0 18px;font-family:Georgia,"Times New Roman",serif;font-size:48px;font-weight:400;line-height:1.08}.feature-body{max-width:510px;margin:0;color:#333630;font-size:15px;line-height:1.7}.feature-proof{max-width:510px;margin:28px 0 0;padding-top:18px;border-top:1px solid var(--line);color:#85847d;font-size:12px;line-height:1.55}
    .garden-final{display:grid;min-height:520px;place-items:center;padding:90px 22px;color:var(--white);text-align:center;background:var(--forest)}.garden-final-inner{max-width:720px}.garden-final h2{margin:0 0 18px;font-family:Georgia,"Times New Roman",serif;font-size:55px;font-weight:400;line-height:1.08}.garden-final p{max-width:620px;margin:0 auto 28px;color:#d8ded9;font-size:15px;line-height:1.7}.garden-final .verified-offer{color:#d7d4a6;font-size:12px;font-weight:700}.garden-final .primary-cta{color:var(--forest);background:var(--white)}.footer{display:flex;min-height:110px;align-items:center;justify-content:space-between;padding:30px 42px;color:#aaa;background:#101310;font-size:10px}.footer .logo{color:var(--white)}.sticky-cta{display:none}
    @media(max-width:760px){body{padding-bottom:68px}.site-header{min-height:58px;padding:0 18px}.logo{font-size:25px}.site-nav>a:not(.nav-cta){display:none}.nav-cta{display:none}.garden-hero{min-height:72svh;align-items:end}.garden-hero-media{object-position:center 30%}.garden-hero-copy{max-width:calc(100% - 40px);margin:0 20px 40px}.garden-hero h1{font-size:47px}.garden-hero-sub{margin:15px 0 21px;font-size:15px}.garden-scene{min-height:460px;align-items:end}.garden-scene-copy{max-width:calc(100% - 40px);margin:0 20px 38px}.garden-scene h2{font-size:38px}.garden-collection{padding:66px 14px 74px}.garden-heading{align-items:start;flex-direction:column;gap:15px;margin-bottom:30px}.garden-heading h2{font-size:38px}.garden-product-grid{grid-template-columns:1fr 1fr;gap:28px 10px}.garden-product-image{aspect-ratio:1}.garden-product-copy{min-height:190px}.garden-product h3{font-size:19px}.garden-feature{min-height:0;grid-template-columns:1fr}.garden-feature-image,.garden-feature:nth-child(even) .garden-feature-image{min-height:420px;order:1}.garden-feature-copy,.garden-feature:nth-child(even) .garden-feature-copy{order:2;padding:58px 22px 64px}.feature-number{margin-bottom:28px}.garden-feature h2{font-size:39px}.garden-final{min-height:420px;padding:72px 22px}.garden-final h2{font-size:41px}.footer{min-height:96px;padding:24px 20px}.sticky-cta{position:fixed;z-index:8;right:0;bottom:0;left:0;display:flex;min-height:68px;align-items:center;padding:9px 12px calc(9px + env(safe-area-inset-bottom));background:var(--white);box-shadow:0 -2px 12px rgba(17,17,17,.12)}.sticky-cta .primary-cta{width:100%;background:var(--forest)}}
    @media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
  </style>
</head>
<body class="template-garden">
  <header class="site-header">
    <a class="logo" href="#top" aria-label="OGL home">OGL</a>
    <nav class="site-nav" aria-label="Campaign navigation">
      <a href="#collection">The edit</a>
      <a href="#details">Why it works</a>
      <a class="nav-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(cta)}</a>
    </nav>
  </header>
  <main id="top">
    <section class="garden-hero" aria-labelledby="hero-title">
      ${imageMarkup(heroAsset, "garden-hero-media", product.name || product.category || "OGL product", true)}
      <div class="garden-hero-copy">
        <p class="eyebrow">${escapeHtml(hero.eyebrow || "An OGL story")}</p>
        <h1 id="hero-title">${escapeHtml(hero.headline || product.name || product.category)}</h1>
        <p class="garden-hero-sub">${escapeHtml(hero.subhead || strategy.central_promise || "")}</p>
        <a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(cta)}</a>
      </div>
    </section>
    <section class="garden-scene">
      ${imageMarkup(sceneAsset, "garden-scene-image", `${product.name || "OGL product"} campaign story`)}
      <div class="garden-scene-copy">
        <p class="section-label">Designed for your rhythm</p>
        <h2>${escapeHtml(copy.section_intro.headline || strategy.central_promise)}</h2>
        <p>${escapeHtml(copy.section_intro.body || strategy.one_sentence_positioning || "")}</p>
      </div>
    </section>
    <section class="garden-collection" id="collection">
      <div class="garden-heading">
        <h2>${escapeHtml(benefits[1]?.headline || "Considered details, made to move")}</h2>
        <p>${escapeHtml(benefits[1]?.body || strategy.reason_to_believe || "")}</p>
      </div>
      <div class="garden-product-grid">${collectionMarkup}</div>
      <div class="garden-action"><a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(cta)}</a></div>
    </section>
    <section class="garden-features" id="details">${featureMarkup}</section>
    <section class="garden-final">
      <div class="garden-final-inner">
        <p class="section-label">OGL</p>
        <h2>${escapeHtml(copy.offer.headline || strategy.central_promise)}</h2>
        <p>${escapeHtml(copy.offer.body || strategy.one_sentence_positioning || "")}</p>
        ${offerText}
        <a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(finalCta)}</a>
      </div>
    </section>
  </main>
  <footer class="footer"><a class="logo" href="#top">OGL</a><span>Campaign preview · Product claims require final brand approval.</span></footer>
  <div class="sticky-cta"><a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(finalCta)}</a></div>
</body>
</html>`;
}

function buildMotionLandingPage(brief) {
  const product = brief.product;
  const copy = brief.copy;
  const hero = copy.hero;
  const strategy = brief.strategy;
  const points = brief.selling_points || [];
  const benefits = copy.benefit_sections || [];
  const purchaseUrl = safeUrl(product.purchase_url);
  const cta = hero.primary_cta || brief.campaign.primary_action || "Explore the details";
  const finalCta = purchaseUrl === "#details" ? "Explore the details" : (copy.offer.cta || cta);
  const title = copy.seo.title || `${product.name} | OGL`;
  const description = copy.seo.description || strategy.one_sentence_positioning || "";
  const assets = [...new Set([
    brief.visual_direction.hero_asset,
    ...brief.visual_direction.supporting_assets,
    ...product.assets.map((asset) => asset.path)
  ].filter(Boolean))];
  const heroAsset = assets[0] || "";
  const secondaryAsset = assets[1] || heroAsset;
  const items = [
    ...points.map((point) => ({ eyebrow: point.pillar, headline: point.headline, body: point.body, proof: point.proof_line })),
    ...benefits.map((benefit) => ({ eyebrow: "Product detail", headline: benefit.headline, body: benefit.body, proof: benefit.proof_points?.join(" · ") || "" }))
  ].filter((item) => item.headline);
  while (items.length < 4) {
    items.push({ eyebrow: "OGL design", headline: product.category || "Made with intention", body: strategy.one_sentence_positioning || "", proof: strategy.reason_to_believe || "" });
  }
  const quickItems = items.slice(0, 4);
  const imageMarkup = (asset, className, alt, eager = false) => asset
    ? `<img class="${className}" src="${escapeHtml(asset)}" alt="${escapeHtml(alt)}"${eager ? "" : ' loading="lazy"'}>`
    : `<div class="${className} asset-placeholder" role="img" aria-label="Product photography required"><span>Product photography required</span></div>`;
  const quickMarkup = quickItems.map((item, index) => `
    <article class="motion-quick"><span>0${index + 1}</span><h3>${escapeHtml(item.headline)}</h3><p>${escapeHtml(item.proof || item.body)}</p></article>
  `).join("");
  const evidenceMarkup = quickItems.map((item, index) => `
    <article class="motion-evidence"><span>PROOF 0${index + 1}</span><h3>${escapeHtml(item.headline)}</h3><p>${escapeHtml(item.proof || item.body)}</p></article>
  `).join("");
  const featureMarkup = quickItems.map((item, index) => `
    <article class="motion-feature">
      ${imageMarkup(assets[index % Math.max(assets.length, 1)], "motion-feature-image", `${product.name || "OGL product"} · ${item.headline}`)}
      <div class="motion-feature-copy"><span>0${index + 1}</span><p class="section-label">${escapeHtml(item.eyebrow)}</p><h2>${escapeHtml(item.headline)}</h2><p>${escapeHtml(item.body)}</p>${item.proof ? `<small>${escapeHtml(item.proof)}</small>` : ""}</div>
    </article>
  `).join("");
  const offerText = product.offer ? `<p class="verified-offer">${escapeHtml(product.offer)}</p>` : "";

  return `<!doctype html>
<html lang="en-US">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description)}">
  <title>${escapeHtml(title)}</title>
  <style>
    :root{--ink:#151515;--cream:#f1ece5;--white:#fff;--stone:#d8d2ca;--warm:#9f7d64;--muted:#69645e;--max:1180px;--r:4px}*{box-sizing:border-box}html{scroll-behavior:smooth;color:var(--ink);background:#eeeae5;font-family:"Helvetica Neue",Arial,sans-serif}body{margin:0;overflow-x:hidden}a{color:inherit;letter-spacing:0}img{display:block;max-width:100%}.asset-placeholder{display:grid;place-items:center;color:#706a64;border:1px dashed #a9a29a;background:#dedbd5;font-size:10px;text-transform:uppercase}.asset-placeholder span{padding:16px;text-align:center}
    .site-header{position:relative;z-index:6;display:flex;min-height:66px;align-items:center;justify-content:space-between;padding:0 42px;background:var(--white)}.logo{font-family:Georgia,"Times New Roman",serif;font-size:31px;text-decoration:none}.site-nav{display:flex;align-items:center;gap:27px}.site-nav a{font-size:11px;text-decoration:none}.primary-cta{display:inline-flex;min-height:46px;align-items:center;justify-content:center;padding:0 22px;color:var(--white);border-radius:var(--r);background:var(--ink);font-size:11px;font-weight:700;text-decoration:none}.nav-cta{min-height:38px;padding-inline:18px}.product-bar{position:sticky;z-index:5;top:0;display:flex;min-height:58px;align-items:center;justify-content:space-between;padding:8px 5vw;border-top:1px solid var(--stone);border-bottom:1px solid var(--stone);background:rgba(255,255,255,.96)}.product-bar strong{font-family:Georgia,"Times New Roman",serif;font-size:16px;font-weight:400}.product-bar .primary-cta{min-height:34px}.page{max-width:var(--max);margin:0 auto;background:var(--white)}
    .motion-hero{position:relative}.motion-hero-image{width:100%;aspect-ratio:16/6;object-fit:cover;background:#aaa49d}.motion-hero-foot{position:relative;display:grid;min-height:230px;align-content:center;padding:45px 38% 44px 34px;background:var(--cream)}.eyebrow,.section-label{margin:0 0 12px;font-size:10px;font-weight:700;letter-spacing:0;text-transform:uppercase}.motion-hero h1{margin:0 0 14px;font-family:Georgia,"Times New Roman",serif;font-size:43px;font-weight:400;line-height:1.08}.motion-hero-sub{margin:0 0 18px;color:var(--muted);font-size:14px;line-height:1.55}.motion-hero-foot .primary-cta{justify-self:start}.motion-float-image{position:absolute;right:5%;bottom:12px;width:28%;height:260px;object-fit:cover;border:6px solid var(--cream);background:#c4beb7}
    .motion-intro{display:grid;grid-template-columns:1.2fr 2.8fr;gap:38px;padding:76px 34px}.motion-intro-copy h2{margin:0 0 15px;font-family:Georgia,"Times New Roman",serif;font-size:31px;font-weight:400;line-height:1.12}.motion-intro-copy p{margin:0;color:var(--muted);font-size:13px;line-height:1.65}.motion-quick-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}.motion-quick{text-align:center}.motion-quick>span{display:grid;width:58px;height:58px;place-items:center;margin:0 auto 15px;border:1px solid var(--stone);border-radius:50%;font-size:10px}.motion-quick h3{min-height:34px;margin:0 0 8px;font-size:12px;line-height:1.35}.motion-quick p{margin:0;color:var(--muted);font-size:10px;line-height:1.45}
    .motion-evidence-section{padding:74px 34px;background:#f6f5f3}.motion-heading{display:flex;align-items:end;justify-content:space-between;gap:30px;margin-bottom:34px}.motion-heading h2{max-width:650px;margin:0;font-family:Georgia,"Times New Roman",serif;font-size:38px;font-weight:400;line-height:1.1}.motion-heading p{max-width:380px;margin:0;color:var(--muted);font-size:12px;line-height:1.6}.motion-evidence-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}.motion-evidence{min-height:245px;padding:25px 20px;background:var(--white)}.motion-evidence>span{font-size:9px}.motion-evidence h3{margin:45px 0 12px;font-family:Georgia,"Times New Roman",serif;font-size:22px;font-weight:400;line-height:1.15}.motion-evidence p{margin:0;color:var(--muted);font-size:11px;line-height:1.55}
    .motion-scene{position:relative;display:grid;min-height:500px;place-items:center;overflow:hidden;color:var(--white);text-align:center;background:#27231f}.motion-scene::after{position:absolute;inset:0;background:rgba(17,17,17,.38);content:""}.motion-scene-image{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.motion-scene-copy{position:relative;z-index:2;max-width:610px;padding:30px}.motion-scene h2{margin:0 0 15px;font-family:Georgia,"Times New Roman",serif;font-size:47px;font-weight:400;line-height:1.08}.motion-scene p{margin:0;font-size:14px;line-height:1.65}
    .motion-features{padding-top:88px}.motion-features>h2{margin:0 34px 38px;font-family:Georgia,"Times New Roman",serif;font-size:41px;font-weight:400}.motion-feature{display:grid;min-height:520px;grid-template-columns:1fr 1fr}.motion-feature-image{width:100%;height:100%;min-height:520px;object-fit:cover;background:#ddd8d1}.motion-feature-copy{display:grid;align-content:center;padding:58px 11%;text-align:center}.motion-feature:nth-child(even) .motion-feature-image{order:2}.motion-feature:nth-child(even) .motion-feature-copy{order:1;background:#f5f1eb}.motion-feature-copy>span{font-size:10px}.motion-feature h2{margin:14px 0 16px;font-family:Georgia,"Times New Roman",serif;font-size:37px;font-weight:400;line-height:1.1}.motion-feature-copy>p:last-of-type{margin:0;color:#47423e;font-size:13px;line-height:1.7}.motion-feature small{display:block;margin-top:24px;padding-top:15px;border-top:1px solid var(--stone);color:#8a847e;font-size:10px;line-height:1.5}
    .motion-final{display:grid;min-height:440px;place-items:center;padding:80px 24px;text-align:center;background:var(--cream)}.motion-final-inner{max-width:700px}.motion-final h2{margin:0 0 17px;font-family:Georgia,"Times New Roman",serif;font-size:49px;font-weight:400}.motion-final p{margin:0 auto 26px;color:var(--muted);font-size:14px;line-height:1.65}.verified-offer{color:#795944!important;font-size:12px!important;font-weight:700}.footer{display:flex;min-height:105px;align-items:center;justify-content:space-between;padding:28px 42px;color:#aaa;background:var(--ink);font-size:10px}.footer .logo{color:var(--white)}.sticky-cta{display:none}
    @media(max-width:760px){body{padding-bottom:68px}.site-header{min-height:58px;padding:0 18px}.logo{font-size:25px}.site-nav>a:not(.nav-cta){display:none}.nav-cta{display:none}.product-bar{top:0;min-height:52px;padding:7px 15px}.product-bar strong{max-width:65%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.product-bar .primary-cta{min-height:34px;padding-inline:13px}.motion-hero-image{aspect-ratio:4/3}.motion-hero-foot{min-height:0;padding:40px 20px 230px}.motion-hero h1{font-size:38px}.motion-float-image{right:20px;bottom:18px;width:calc(100% - 40px);height:190px;border-width:4px}.motion-intro{grid-template-columns:1fr;padding:58px 18px}.motion-quick-grid{grid-template-columns:1fr 1fr;gap:34px 14px}.motion-evidence-section{padding:62px 15px}.motion-heading{align-items:start;flex-direction:column}.motion-heading h2{font-size:35px}.motion-evidence-grid{grid-template-columns:1fr 1fr;gap:8px}.motion-evidence{min-height:220px;padding:20px 14px}.motion-evidence h3{margin-top:32px;font-size:19px}.motion-scene{min-height:430px}.motion-scene h2{font-size:38px}.motion-features{padding-top:65px}.motion-features>h2{margin:0 18px 30px;font-size:36px}.motion-feature{min-height:0;grid-template-columns:1fr}.motion-feature-image,.motion-feature:nth-child(even) .motion-feature-image{min-height:390px;order:1}.motion-feature-copy,.motion-feature:nth-child(even) .motion-feature-copy{order:2;padding:52px 20px 58px}.motion-feature h2{font-size:34px}.motion-final{min-height:390px;padding:68px 20px}.motion-final h2{font-size:40px}.footer{padding:24px 18px}.sticky-cta{position:fixed;z-index:8;right:0;bottom:0;left:0;display:flex;min-height:68px;align-items:center;padding:9px 12px calc(9px + env(safe-area-inset-bottom));background:var(--white);box-shadow:0 -2px 12px rgba(17,17,17,.12)}.sticky-cta .primary-cta{width:100%}}
  </style>
</head>
<body class="template-motion">
  <header class="site-header"><a class="logo" href="#top">OGL</a><nav class="site-nav"><a href="#proof">Proof</a><a href="#details">Details</a><a class="primary-cta nav-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(cta)}</a></nav></header>
  <div class="product-bar"><strong>${escapeHtml(product.name || product.category || "OGL")}</strong><a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(cta)}</a></div>
  <main class="page" id="top">
    <section class="motion-hero">${imageMarkup(heroAsset, "motion-hero-image", product.name || "OGL product", true)}<div class="motion-hero-foot"><p class="eyebrow">${escapeHtml(hero.eyebrow || "OGL in motion")}</p><h1>${escapeHtml(hero.headline || product.name || product.category)}</h1><p class="motion-hero-sub">${escapeHtml(hero.subhead || strategy.central_promise || "")}</p><a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(cta)}</a>${imageMarkup(secondaryAsset, "motion-float-image", `${product.name || "OGL product"} alternate view`)}</div></section>
    <section class="motion-intro"><div class="motion-intro-copy"><p class="section-label">Built for the full day</p><h2>${escapeHtml(copy.section_intro.headline || strategy.central_promise)}</h2><p>${escapeHtml(copy.section_intro.body || strategy.one_sentence_positioning || "")}</p></div><div class="motion-quick-grid">${quickMarkup}</div></section>
    <section class="motion-evidence-section" id="proof"><div class="motion-heading"><h2>${escapeHtml(copy.sensory_proof.headline || "The details behind the ease")}</h2><p>${escapeHtml(copy.sensory_proof.body || strategy.reason_to_believe || "")}</p></div><div class="motion-evidence-grid">${evidenceMarkup}</div></section>
    <section class="motion-scene">${imageMarkup(secondaryAsset, "motion-scene-image", `${product.name || "OGL product"} in motion`)}<div class="motion-scene-copy"><p class="section-label">Real-life versatility</p><h2>${escapeHtml(copy.versatility.headline || strategy.central_promise)}</h2><p>${escapeHtml(copy.versatility.body || strategy.one_sentence_positioning || "")}</p></div></section>
    <section class="motion-features" id="details"><h2>${escapeHtml(benefits[0]?.headline || "Comfort, unpacked")}</h2>${featureMarkup}</section>
    <section class="motion-final"><div class="motion-final-inner"><p class="section-label">OGL</p><h2>${escapeHtml(copy.offer.headline || strategy.central_promise)}</h2><p>${escapeHtml(copy.offer.body || strategy.one_sentence_positioning || "")}</p>${offerText}<a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(finalCta)}</a></div></section>
  </main>
  <footer class="footer"><a class="logo" href="#top">OGL</a><span>Campaign preview · Product claims require final brand approval.</span></footer><div class="sticky-cta"><a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(finalCta)}</a></div>
</body>
</html>`;
}

function buildProofLandingPage(brief) {
  const product = brief.product;
  const copy = brief.copy;
  const hero = copy.hero;
  const strategy = brief.strategy;
  const points = brief.selling_points || [];
  const benefits = copy.benefit_sections || [];
  const purchaseUrl = safeUrl(product.purchase_url);
  const cta = hero.primary_cta || brief.campaign.primary_action || "Explore the details";
  const finalCta = purchaseUrl === "#details" ? "Explore the details" : (copy.offer.cta || cta);
  const title = copy.seo.title || `${product.name} | OGL`;
  const description = copy.seo.description || strategy.one_sentence_positioning || "";
  const assets = [...new Set([
    brief.visual_direction.hero_asset,
    ...brief.visual_direction.supporting_assets,
    ...product.assets.map((asset) => asset.path)
  ].filter(Boolean))];
  const heroAsset = assets[0] || "";
  const secondaryAsset = assets[1] || heroAsset;
  const items = [
    ...points.map((point) => ({ eyebrow: point.pillar, headline: point.headline, body: point.body, proof: point.proof_line })),
    ...benefits.map((benefit) => ({ eyebrow: "Product detail", headline: benefit.headline, body: benefit.body, proof: benefit.proof_points?.join(" · ") || "" }))
  ].filter((item) => item.headline);
  while (items.length < 4) items.push({ eyebrow: "OGL design", headline: product.category || "Made with intention", body: strategy.one_sentence_positioning || "", proof: strategy.reason_to_believe || "" });
  const proofItems = items.slice(0, 4);
  const featureItems = items.slice(0, 3);
  const imageMarkup = (asset, className, alt, eager = false) => asset
    ? `<img class="${className}" src="${escapeHtml(asset)}" alt="${escapeHtml(alt)}"${eager ? "" : ' loading="lazy"'}>`
    : `<div class="${className} asset-placeholder" role="img" aria-label="Product photography required"><span>Product photography required</span></div>`;
  const indexMarkup = proofItems.map((item, index) => `<article class="proof-index-item"><span>0${index + 1}</span><h3>${escapeHtml(item.headline)}</h3><p>${escapeHtml(item.proof || item.body)}</p></article>`).join("");
  const cardMarkup = proofItems.map((item, index) => `<article class="proof-card"><span>VERIFIED DETAIL 0${index + 1}</span><h3>${escapeHtml(item.headline)}</h3><p>${escapeHtml(item.body)}</p></article>`).join("");
  const featureMarkup = featureItems.map((item, index) => `
    <article class="proof-feature">
      ${imageMarkup(assets[index % Math.max(assets.length, 1)], "proof-feature-image", `${product.name || "OGL product"} · ${item.headline}`)}
      <div class="proof-feature-copy"><span>0${index + 1}</span><p class="section-label">${escapeHtml(item.eyebrow)}</p><h2>${escapeHtml(item.headline)}</h2><p>${escapeHtml(item.body)}</p>${item.proof ? `<small>${escapeHtml(item.proof)}</small>` : ""}</div>
    </article>
  `).join("");
  const offerText = product.offer ? `<p class="verified-offer">${escapeHtml(product.offer)}</p>` : "";

  return `<!doctype html>
<html lang="en-US">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escapeHtml(description)}">
  <title>${escapeHtml(title)}</title>
  <style>
    :root{--ink:#14171b;--navy:#263746;--blue:#8da6bc;--sky:#e8eef2;--cream:#f2eee8;--white:#fff;--line:#d9dde0;--muted:#68717a;--max:1440px;--r:4px}*{box-sizing:border-box}html{scroll-behavior:smooth;color:var(--ink);background:var(--white);font-family:"Helvetica Neue",Arial,sans-serif}body{margin:0;overflow-x:hidden}a{color:inherit;letter-spacing:0}img{display:block;max-width:100%}.asset-placeholder{display:grid;place-items:center;color:#68717a;border:1px dashed #aeb6bc;background:#e2e6e8;font-size:10px;text-transform:uppercase}.asset-placeholder span{padding:16px;text-align:center}
    .site-header{position:relative;z-index:6;display:flex;min-height:66px;align-items:center;justify-content:space-between;padding:0 42px;border-bottom:1px solid var(--line);background:var(--white)}.logo{font-family:Georgia,"Times New Roman",serif;font-size:31px;text-decoration:none}.site-nav{display:flex;align-items:center;gap:28px}.site-nav a{font-size:11px;text-decoration:none}.primary-cta{display:inline-flex;min-height:46px;align-items:center;justify-content:center;padding:0 22px;color:var(--white);border-radius:var(--r);background:var(--navy);font-size:11px;font-weight:700;text-decoration:none}.nav-cta{min-height:38px}.eyebrow,.section-label{margin:0 0 13px;font-size:10px;font-weight:700;letter-spacing:0;text-transform:uppercase}
    .proof-hero{display:grid;min-height:720px;grid-template-columns:40% 60%;background:var(--cream)}.proof-hero-copy{display:grid;align-content:center;padding:65px 10%}.proof-hero h1{margin:0 0 16px;font-family:Georgia,"Times New Roman",serif;font-size:56px;font-weight:400;line-height:1.04}.proof-hero-sub{margin:0 0 24px;color:#34383d;font-size:15px;line-height:1.6}.evidence-box{margin:0 0 25px;padding:20px;border-left:3px solid var(--blue);background:var(--white)}.evidence-box strong{display:block;margin-bottom:8px;font-size:11px;text-transform:uppercase}.evidence-box p{margin:0;color:var(--muted);font-size:12px;line-height:1.55}.hero-thumbs{display:grid;max-width:300px;grid-template-columns:1fr 1fr;gap:8px;margin-top:28px}.hero-thumb{width:100%;aspect-ratio:1;object-fit:cover;background:#ddd}.proof-hero-media{width:100%;height:100%;min-height:720px;object-fit:cover;background:var(--blue)}
    .proof-narrative{display:grid;min-height:430px;place-items:center;padding:80px 24px;text-align:center}.proof-narrative-inner{max-width:900px}.proof-narrative h2{margin:0 0 22px;font-family:Georgia,"Times New Roman",serif;font-size:49px;font-weight:400;line-height:1.08}.proof-narrative p{max-width:760px;margin:0 auto;color:var(--muted);font-size:15px;line-height:1.8}
    .proof-index{display:grid;max-width:var(--max);margin:0 auto;padding:0 42px 100px;grid-template-columns:repeat(4,1fr);gap:18px}.proof-index-item{text-align:center}.proof-index-item>span{display:grid;width:66px;height:66px;place-items:center;margin:0 auto 18px;border:1px solid var(--navy);border-radius:50%;font-size:10px}.proof-index-item h3{min-height:42px;margin:0 0 9px;font-family:Georgia,"Times New Roman",serif;font-size:21px;font-weight:400}.proof-index-item p{margin:0;color:var(--muted);font-size:10px;line-height:1.5}
    .proof-card-section{padding:92px 42px 104px;background:#f4f5f6}.proof-section-heading{display:flex;max-width:var(--max);align-items:end;justify-content:space-between;gap:30px;margin:0 auto 40px}.proof-section-heading h2{max-width:700px;margin:0;font-family:Georgia,"Times New Roman",serif;font-size:43px;font-weight:400}.proof-section-heading p{max-width:430px;margin:0;color:var(--muted);font-size:13px;line-height:1.65}.proof-card-grid{display:grid;max-width:var(--max);margin:0 auto;grid-template-columns:repeat(4,1fr);gap:14px}.proof-card{min-height:270px;padding:28px 24px;background:var(--white)}.proof-card>span{color:var(--blue);font-size:9px}.proof-card h3{margin:55px 0 13px;font-family:Georgia,"Times New Roman",serif;font-size:24px;font-weight:400;line-height:1.15}.proof-card p{margin:0;color:var(--muted);font-size:12px;line-height:1.6}
    .proof-statement{display:grid;min-height:340px;place-items:center;padding:65px 24px;color:var(--navy);text-align:center;background:var(--sky)}.proof-statement blockquote{max-width:900px;margin:0;font-family:Georgia,"Times New Roman",serif;font-size:45px;line-height:1.12}.proof-statement p{margin:23px 0 0;font-size:11px;text-transform:uppercase}
    .proof-features{padding:100px 42px 112px}.proof-features>h2{max-width:var(--max);margin:0 auto 42px;font-family:Georgia,"Times New Roman",serif;font-size:44px;font-weight:400}.proof-feature{display:grid;max-width:var(--max);min-height:560px;margin:0 auto 24px;grid-template-columns:58% 42%;background:#edf1f3}.proof-feature:nth-child(odd){grid-template-columns:42% 58%;background:var(--cream)}.proof-feature:nth-child(odd) .proof-feature-image{order:2}.proof-feature:nth-child(odd) .proof-feature-copy{order:1}.proof-feature-image{width:100%;height:100%;min-height:560px;object-fit:cover}.proof-feature-copy{display:grid;align-content:center;padding:68px 12%}.proof-feature-copy>span{display:grid;width:42px;height:42px;place-items:center;margin-bottom:30px;border:1px solid var(--navy);border-radius:50%;font-size:10px}.proof-feature h2{margin:0 0 17px;font-family:Georgia,"Times New Roman",serif;font-size:41px;font-weight:400;line-height:1.08}.proof-feature-copy>p:last-of-type{margin:0;color:#3f484f;font-size:14px;line-height:1.7}.proof-feature small{display:block;margin-top:26px;padding-top:16px;border-top:1px solid #c4cbd0;color:#78838a;font-size:11px;line-height:1.55}
    .proof-final{display:grid;min-height:450px;place-items:center;padding:80px 22px;color:var(--white);text-align:center;background:var(--navy)}.proof-final-inner{max-width:720px}.proof-final h2{margin:0 0 18px;font-family:Georgia,"Times New Roman",serif;font-size:52px;font-weight:400}.proof-final p{margin:0 auto 27px;color:#dce4e8;font-size:15px;line-height:1.7}.proof-final .verified-offer{color:#d9d6ad;font-size:12px;font-weight:700}.proof-final .primary-cta{color:var(--navy);background:var(--white)}.footer{display:flex;min-height:105px;align-items:center;justify-content:space-between;padding:28px 42px;color:#aaa;background:#10161a;font-size:10px}.footer .logo{color:var(--white)}.sticky-cta{display:none}
    @media(max-width:760px){body{padding-bottom:68px}.site-header{min-height:58px;padding:0 18px}.logo{font-size:25px}.site-nav>a:not(.nav-cta){display:none}.nav-cta{display:none}.proof-hero{min-height:0;grid-template-columns:1fr}.proof-hero-copy{padding:52px 20px 46px}.proof-hero h1{font-size:43px}.proof-hero-media{min-height:430px;grid-row:1}.proof-hero-copy{grid-row:2}.hero-thumbs{max-width:none}.proof-narrative{min-height:360px;padding:66px 20px}.proof-narrative h2{font-size:38px}.proof-index{padding:0 16px 72px;grid-template-columns:1fr 1fr;gap:36px 14px}.proof-card-section{padding:65px 14px 72px}.proof-section-heading{align-items:start;flex-direction:column}.proof-section-heading h2{font-size:36px}.proof-card-grid{grid-template-columns:1fr 1fr;gap:8px}.proof-card{min-height:245px;padding:21px 15px}.proof-card h3{margin-top:38px;font-size:20px}.proof-statement{min-height:300px;padding:55px 20px}.proof-statement blockquote{font-size:34px}.proof-features{padding:70px 14px 78px}.proof-features>h2{font-size:37px}.proof-feature,.proof-feature:nth-child(odd){min-height:0;grid-template-columns:1fr}.proof-feature-image,.proof-feature:nth-child(odd) .proof-feature-image{min-height:410px;order:1}.proof-feature-copy,.proof-feature:nth-child(odd) .proof-feature-copy{order:2;padding:55px 21px 62px}.proof-feature h2{font-size:36px}.proof-final{min-height:400px;padding:70px 20px}.proof-final h2{font-size:41px}.footer{padding:24px 18px}.sticky-cta{position:fixed;z-index:8;right:0;bottom:0;left:0;display:flex;min-height:68px;align-items:center;padding:9px 12px calc(9px + env(safe-area-inset-bottom));background:var(--white);box-shadow:0 -2px 12px rgba(17,17,17,.12)}.sticky-cta .primary-cta{width:100%}}
  </style>
</head>
<body class="template-proof">
  <header class="site-header"><a class="logo" href="#top">OGL</a><nav class="site-nav"><a href="#evidence">Evidence</a><a href="#details">Details</a><a class="primary-cta nav-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(cta)}</a></nav></header>
  <main id="top">
    <section class="proof-hero"><div class="proof-hero-copy"><p class="eyebrow">${escapeHtml(hero.eyebrow || "Evidence-led comfort")}</p><h1>${escapeHtml(hero.headline || product.name || product.category)}</h1><p class="proof-hero-sub">${escapeHtml(hero.subhead || strategy.central_promise || "")}</p><div class="evidence-box"><strong>Why it works</strong><p>${escapeHtml(strategy.reason_to_believe || copy.section_intro.body || "")}</p></div><a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(cta)}</a><div class="hero-thumbs">${imageMarkup(heroAsset, "hero-thumb", `${product.name || "OGL product"} view one`)}${imageMarkup(secondaryAsset, "hero-thumb", `${product.name || "OGL product"} view two`)}</div></div>${imageMarkup(heroAsset, "proof-hero-media", product.name || "OGL product", true)}</section>
    <section class="proof-narrative" id="evidence"><div class="proof-narrative-inner"><p class="section-label">Built on supplied evidence</p><h2>${escapeHtml(copy.section_intro.headline || strategy.central_promise)}</h2><p>${escapeHtml(copy.section_intro.body || strategy.reason_to_believe || "")}</p></div></section>
    <section class="proof-index">${indexMarkup}</section>
    <section class="proof-card-section"><div class="proof-section-heading"><h2>${escapeHtml(copy.sensory_proof.headline || "What the details add up to")}</h2><p>${escapeHtml(copy.sensory_proof.body || strategy.one_sentence_positioning || "")}</p></div><div class="proof-card-grid">${cardMarkup}</div></section>
    <section class="proof-statement"><div><blockquote>“${escapeHtml(strategy.central_promise || hero.subhead || product.name || "Designed for real life") }”</blockquote><p>OGL campaign promise</p></div></section>
    <section class="proof-features" id="details"><h2>${escapeHtml(benefits[0]?.headline || "Why it belongs in your day")}</h2>${featureMarkup}</section>
    <section class="proof-final"><div class="proof-final-inner"><p class="section-label">OGL</p><h2>${escapeHtml(copy.offer.headline || strategy.central_promise)}</h2><p>${escapeHtml(copy.offer.body || strategy.one_sentence_positioning || "")}</p>${offerText}<a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(finalCta)}</a></div></section>
  </main>
  <footer class="footer"><a class="logo" href="#top">OGL</a><span>Campaign preview · Product claims require final brand approval.</span></footer><div class="sticky-cta"><a class="primary-cta" href="${escapeHtml(purchaseUrl)}">${escapeHtml(finalCta)}</a></div>
</body>
</html>`;
}

async function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function waitForMediaEvent(target, eventName, timeoutMs = 15_000) {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => {
      cleanup();
      reject(new Error("视频读取超时，请尝试 MP4 或 WebM 格式。"));
    }, timeoutMs);
    const onSuccess = () => {
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("无法读取该视频，请尝试 MP4 或 WebM 格式。"));
    };
    const cleanup = () => {
      window.clearTimeout(timeout);
      target.removeEventListener(eventName, onSuccess);
      target.removeEventListener("error", onError);
    };
    target.addEventListener(eventName, onSuccess, { once: true });
    target.addEventListener("error", onError, { once: true });
  });
}

async function videoToAnalysisFrame(file) {
  const previewUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = previewUrl;

  try {
    await waitForMediaEvent(video, "loadeddata");
    if (Number.isFinite(video.duration) && video.duration > 0.3) {
      video.currentTime = Math.min(0.5, video.duration / 2);
      await waitForMediaEvent(video, "seeked");
    }
    const maxDimension = 1_600;
    const scale = Math.min(1, maxDimension / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
    return { dataUrl: canvas.toDataURL("image/jpeg", 0.86), previewUrl };
  } catch (error) {
    URL.revokeObjectURL(previewUrl);
    throw error;
  }
}

async function urlToDataUrl(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  const blob = await response.blob();
  return fileToDataUrl(blob);
}

async function preloadDefaultAssets() {
  const paths = [...new Set([
    ...state.brief.product.assets.map((asset) => asset.path),
    state.brief.visual_direction.hero_asset,
    ...state.brief.visual_direction.supporting_assets
  ].filter((item) => item?.startsWith("/") || item?.startsWith("./")))];

  await Promise.all(paths.map(async (assetPath) => {
    try {
      state.assetData.set(assetPath, await urlToDataUrl(assetPath));
    } catch {
      // The preview still works with a normal URL if embedding fails.
    }
  }));
}

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  window.setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 1_000);
}

function briefForDownload() {
  const brief = clone(state.brief);
  state.uploadedAssets.forEach((asset, index) => {
    brief.product.assets.push({
      path: `browser-upload://asset-${index + 1}`,
      type: asset.kind === "video" ? "video" : "image",
      subject: asset.subject,
      orientation: "unknown",
      crop_notes: asset.kind === "video"
        ? "Source video used for analysis; replace with a hosted production video before publishing."
        : "Replace with a hosted production asset path before publishing."
    });
  });
  return brief;
}

function bindEvents() {
  elements.stageLinks.forEach((link) => {
    link.addEventListener("click", () => showStage(Number(link.dataset.stage)));
  });

  elements.productForm.addEventListener("submit", handleAnalyze);
  elements.evidence.addEventListener("beforeinput", () => {
    if (state.exampleSourceActive) beginNewSourceInput("");
  });
  elements.evidence.addEventListener("input", () => {
    if (state.exampleSourceActive) {
      beginNewSourceInput(insertedSourceText(elements.evidence.value, state.exampleSourceText));
      return;
    }
    beginNewSourceInput(elements.evidence.value);
  });
  elements.continueButton.addEventListener("click", () => showStage(2));
  elements.backButton.addEventListener("click", () => showStage(1));

  elements.centralPromise.addEventListener("input", () => {
    state.brief.strategy.central_promise = elements.centralPromise.value;
    state.brief.copy.hero.subhead = elements.centralPromise.value;
    saveBrief();
  });

  elements.positioning.addEventListener("input", () => {
    state.brief.strategy.one_sentence_positioning = elements.positioning.value;
    saveBrief();
  });

  elements.toggleClaimsButton.addEventListener("click", () => {
    const expanded = elements.toggleClaimsButton.getAttribute("aria-expanded") === "true";
    elements.toggleClaimsButton.setAttribute("aria-expanded", String(!expanded));
    elements.toggleClaimsButton.textContent = expanded ? "+" : "−";
    elements.claimGuardrails.hidden = expanded;
  });

  elements.assetUpload.addEventListener("change", async () => {
    const files = [...elements.assetUpload.files];
    if (files.length) beginNewSourceInput();
    const availableSlots = Math.max(0, 4 - state.uploadedAssets.length);
    const acceptedFiles = files.slice(0, availableSlots);
    let skipped = files.length - acceptedFiles.length;
    let addedImages = 0;
    let addedVideos = 0;

    for (const file of acceptedFiles) {
      const isImage = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
      const isVideo = ["video/mp4", "video/webm", "video/quicktime"].includes(file.type);
      if (!isImage && !isVideo) {
        setMessage(`${file.name} 格式不受支持。`, true);
        skipped += 1;
        continue;
      }
      const sizeLimit = isVideo ? 25_000_000 : 5_000_000;
      if (file.size > sizeLimit) {
        setMessage(`${file.name} 超过 ${isVideo ? "25" : "5"} MB，未添加。`, true);
        skipped += 1;
        continue;
      }
      try {
        if (isVideo) {
          const frame = await videoToAnalysisFrame(file);
          state.uploadedAssets.push({ ...frame, kind: "video", subject: file.name });
          addedVideos += 1;
        } else {
          state.uploadedAssets.push({ dataUrl: await fileToDataUrl(file), kind: "image", subject: file.name });
          addedImages += 1;
        }
      } catch (error) {
        setMessage(`${file.name}：${error.message}`, true);
        skipped += 1;
      }
    }
    elements.assetUpload.value = "";
    renderAssets();
    renderPublishChecks();
    const addedLabels = [
      addedImages && `${addedImages} 张图片`,
      addedVideos && `${addedVideos} 个视频`
    ].filter(Boolean).join("、");
    if (files.length && !skipped) setMessage(`${addedLabels}已加入本次分析。`);
    if (skipped) setMessage(`已添加 ${addedLabels || "0 个附件"}；部分文件因数量、格式或大小限制未加入。`, true);
  });

  elements.refreshPreviewButton.addEventListener("click", renderPreview);
  [elements.heroEyebrow, elements.heroHeadline, elements.heroSubhead, elements.heroCta].forEach((field) => {
    field.addEventListener("change", renderPreview);
  });

  elements.templateButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.pageTemplate = button.dataset.template;
      saveTemplate();
      syncTemplateControls();
      renderPreview();
    });
  });

  elements.deviceButtons.forEach((button) => {
    button.addEventListener("click", () => {
      state.previewDevice = button.dataset.device;
      elements.deviceButtons.forEach((item) => {
        const active = item === button;
        item.classList.toggle("is-active", active);
        item.setAttribute("aria-pressed", String(active));
      });
      elements.deviceFrame.className = `device-frame ${state.previewDevice}`;
      elements.previewLabel.textContent = state.previewDevice === "mobile" ? "Mobile · 390 px" : "Desktop · 1440 px";
    });
  });

  elements.downloadBriefButton.addEventListener("click", () => {
    syncBriefFromForm();
    syncBriefFromBuilder();
    downloadFile(`${slugify(state.brief.product.name)}-offer-brief.json`, `${JSON.stringify(briefForDownload(), null, 2)}\n`, "application/json");
  });

  elements.exportHtmlButton.addEventListener("click", async () => {
    syncBriefFromBuilder();
    elements.exportHtmlButton.disabled = true;
    elements.exportHtmlButton.textContent = "正在打包…";
    try {
      await preloadDefaultAssets();
      const html = buildLandingPage(getRenderableBrief(true));
      downloadFile(`${slugify(state.brief.product.name)}-campaign.html`, html, "text/html;charset=utf-8");
    } finally {
      elements.exportHtmlButton.disabled = false;
      elements.exportHtmlButton.textContent = "下载 HTML";
    }
  });

  elements.resetButton.addEventListener("click", () => {
    if (!window.confirm("恢复示例会覆盖当前浏览器中的文案修改。继续吗？")) return;
    state.brief = clone(state.sampleBrief);
    state.uploadedAssets.forEach((asset) => {
      if (asset.previewUrl?.startsWith("blob:")) URL.revokeObjectURL(asset.previewUrl);
    });
    state.uploadedAssets = [];
    state.assetData.clear();
    elements.productUrl.value = "";
    state.sourceInputPristine = true;
    saveBrief();
    syncFormFromBrief();
    setExampleSourceActive(true);
    renderBrief();
    syncBuilderFields();
    renderPreview();
    preloadDefaultAssets();
    setMessage("已恢复 The Ease Bra Top 示例。", false);
  });
}

async function initialize() {
  try {
    const [briefResponse, statusResponse] = await Promise.all([
      fetch("./ogl-offer-brief.json"),
      fetch("./api/status")
    ]);
    if (!briefResponse.ok) throw new Error("Could not load the sample brief.");
    state.sampleBrief = await briefResponse.json();
    const status = statusResponse.ok ? await statusResponse.json() : { aiEnabled: false, model: null, visionModel: null, provider: null };
    state.aiEnabled = Boolean(status.aiEnabled);
    state.model = status.model;
    state.visionModel = status.visionModel;
    state.provider = status.provider;

    const saved = localStorage.getItem(STORAGE_KEY);
    const savedTemplate = localStorage.getItem(TEMPLATE_KEY);
    state.brief = saved ? JSON.parse(saved) : clone(state.sampleBrief);
    state.pageTemplate = ["template1", "template2", "template3", "template4", "template5"].includes(savedTemplate) ? savedTemplate : "template1";
    state.sourceInputPristine = true;

    elements.connectionStatus.classList.add(state.aiEnabled ? "is-online" : "is-demo");
    elements.connectionStatus.lastElementChild.textContent = state.aiEnabled
      ? `${state.provider || "AI"} · ${state.visionModel && state.visionModel !== state.model ? "双模型已连接" : state.model}`
      : "示例模式 · AI 未连接";

    syncFormFromBrief();
    setExampleSourceActive(!saved || isExampleBrief(state.brief));
    renderBrief();
    syncBuilderFields();
    syncTemplateControls();
    bindEvents();
    renderPreview();
    preloadDefaultAssets();
  } catch (error) {
    document.body.innerHTML = `<main style="padding:40px;font-family:Arial,sans-serif"><h1>OGL Campaign Studio</h1><p>${escapeHtml(error.message)}</p></main>`;
  }
}

initialize();
