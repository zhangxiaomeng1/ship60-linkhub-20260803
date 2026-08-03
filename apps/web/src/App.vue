<script setup lang="ts">
import { computed, onMounted, ref } from "vue";

type Link = {
  code: string;
  url: string;
  status: "active" | "disabled";
  clicks: number;
  created_at?: string;
  updated_at?: string;
};

const apiUrl = import.meta.env.VITE_API_URL ?? "http://localhost:3000";
const url = ref("");
const links = ref<Link[]>([]);
const loading = ref(false);
const submitting = ref(false);
const error = ref("");

const totalClicks = computed(() =>
  links.value.reduce((sum, link) => sum + link.clicks, 0),
);

const activeCount = computed(
  () => links.value.filter((link) => link.status === "active").length,
);

function shortLinkHref(code: string) {
  return `${apiUrl}/links/${code}`;
}

async function refresh() {
  const response = await fetch(`${apiUrl}/links`);
  if (!response.ok) throw new Error("无法读取短链接");
  const data = (await response.json()) as Link[];
  links.value = data;
}

async function createLink() {
  if (submitting.value) return;
  error.value = "";
  const target = url.value.trim();
  if (!target) {
    error.value = "请输入要缩短的链接";
    return;
  }
  submitting.value = true;
  try {
    const response = await fetch(`${apiUrl}/links`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: target }),
    });
    const data = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    if (!response.ok) {
      error.value = data.error ?? `创建失败(${response.status})`;
      return;
    }
    url.value = "";
    await refresh();
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "创建失败";
  } finally {
    submitting.value = false;
  }
}

async function toggleStatus(link: Link) {
  error.value = "";
  const next = link.status === "active" ? "disabled" : "active";
  try {
    const response = await fetch(`${apiUrl}/links/${link.code}/status`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: next }),
    });
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      error.value = data.error ?? `状态切换失败(${response.status})`;
      return;
    }
    await refresh();
  } catch (cause) {
    error.value =
      cause instanceof Error ? cause.message : "状态切换失败";
  }
}

function copyLink(link: Link) {
  const href = shortLinkHref(link.code);
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(href).catch(() => {
      /* noop */
    });
  }
}

onMounted(async () => {
  loading.value = true;
  try {
    await refresh();
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : "加载失败";
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <main class="shell">
    <header class="hero">
      <div>
        <p class="eyebrow">SHIP60 / CHALLENGE #001</p>
        <h1>LinkHub</h1>
        <p class="lede">把散落的长链接，变成可追踪的增长入口。</p>
      </div>
      <div class="metric-row">
        <div class="metric">
          <span>总点击</span>
          <strong>{{ totalClicks }}</strong>
        </div>
        <div class="metric">
          <span>活跃链接</span>
          <strong>{{ activeCount }}</strong>
        </div>
      </div>
    </header>

    <section class="create-card">
      <label for="target-url">创建新的短链接</label>
      <div class="create-row">
        <input
          id="target-url"
          v-model="url"
          data-testid="url-input"
          placeholder="https://example.com/your-campaign"
          type="url"
          @keydown.enter="createLink"
        />
        <button
          data-testid="create-button"
          :disabled="submitting || loading"
          @click="createLink"
        >
          {{ submitting ? "生成中…" : "生成短链" }}
        </button>
      </div>
      <p v-if="error" class="error" data-testid="error-message">{{ error }}</p>
    </section>

    <section class="links-card">
      <div class="section-heading">
        <div>
          <p class="eyebrow">LIVE LINKS</p>
          <h2>链接资产</h2>
        </div>
        <button class="ghost" :disabled="loading" @click="refresh">刷新</button>
      </div>

      <div class="table-wrap" data-testid="links-list">
        <table>
          <thead>
            <tr>
              <th>短链</th>
              <th>目标地址</th>
              <th>点击</th>
              <th>状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="link in links" :key="link.code" data-testid="link-row">
              <td>
                <a
                  class="short"
                  :href="shortLinkHref(link.code)"
                  target="_blank"
                  rel="noopener"
                >
                  /{{ link.code }}
                </a>
                <button class="mini" type="button" @click="copyLink(link)">
                  复制
                </button>
              </td>
              <td class="target">{{ link.url }}</td>
              <td>{{ link.clicks }}</td>
              <td>
                <span class="status" :class="link.status">{{ link.status }}</span>
              </td>
              <td>
                <button
                  class="ghost"
                  data-testid="status-toggle"
                  @click="toggleStatus(link)"
                >
                  {{ link.status === "active" ? "禁用" : "启用" }}
                </button>
              </td>
            </tr>
            <tr v-if="!links.length">
              <td colspan="5" class="empty">还没有链接。创建第一条增长入口。</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </main>
</template>
