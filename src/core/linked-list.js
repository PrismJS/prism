/**
 * @template T
 */
export class LinkedList {
	/**
	 * @template T
	 * @type {LinkedListHeadNode<T>}
	 */
	head;

	/**
	 * @template T
	 * @type {LinkedListTailNode<T>}
	 */
	tail;

	/** @type {number} */
	length;

	constructor () {
		/**
		 * @type {LinkedListHeadNode<T>}
		 */
		const head = { value: null, prev: null, next: /** @type {any} */ (null) };

		/**
		 * @type {LinkedListTailNode<T>}
		 */
		const tail = { value: null, prev: head, next: null };
		head.next = tail;

		this.head = head;
		this.tail = tail;
		this.length = 0;
	}

	/**
	 * Adds a new node with the given value to the list.
	 *
	 * @param {LinkedListHeadNode<T> | LinkedListMiddleNode<T>} node
	 * @param {T} value
	 * @returns {LinkedListMiddleNode<T>}
	 */
	addAfter (node, value) {
		// assumes that node != list.tail && values.length >= 0
		const next = node.next;

		/** @type {LinkedListMiddleNode<T>} */
		const newNode = { value, prev: node, next };
		node.next = newNode;
		next.prev = newNode;
		this.length++;

		return newNode;
	}

	/**
	 * Removes `count` nodes after the given node. The given node will not be removed.
	 * A removed node gets `prev = null`, so code that keeps one can tell that it left the list.
	 *
	 * @param {LinkedListHeadNode<T> | LinkedListMiddleNode<T>} node
	 * @param {number} count
	 */
	removeRange (node, count) {
		let next = node.next;
		let i = 0;
		for (; i < count && next.next !== null; i++) {
			next.prev = /** @type {any} */ (null);
			next = next.next;
		}
		node.next = next;
		next.prev = node;
		this.length -= i;
	}

	/**
	 * @returns {T[]}
	 */
	toArray () {
		const array = [];
		let node = this.head.next;
		while (node.next !== null) {
			array.push(node.value);
			node = node.next;
		}
		return array;
	}
}

/**
 * @template T
 * @typedef {object} LinkedListHeadNode
 * @property {null} value
 * @property {null} prev
 * @property {LinkedListMiddleNode<T> | LinkedListTailNode<T>} next
 */
/**
 * @template T
 * @typedef {object} LinkedListMiddleNode
 * @property {T} value
 * @property {LinkedListMiddleNode<T> | LinkedListHeadNode<T>} prev
 * @property {LinkedListMiddleNode<T> | LinkedListTailNode<T>} next
 */

/**
 * @template T
 * @typedef {object} LinkedListTailNode
 * @property {null} value
 * @property {LinkedListMiddleNode<T> | LinkedListHeadNode<T>} prev
 * @property {null} next
 */
